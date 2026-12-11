import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createDriveFolder,
  findDriveFolder,
  getDriveFileMetadata,
  getValidAccessToken,
  listDriveImagesInFolder,
} from "./googleDriveClient";
import type {
  DestinationRow,
  PlaceBlockRow,
  TripPhotoRow,
  TripRow,
} from "@/types/database";

if (typeof window !== "undefined") {
  throw new Error("driveFolderService must only be imported on the server.");
}

export const KOTO_ROOT_FOLDER_NAME = "Koto Trips";
const GENERAL_DESTINATION_FOLDER_NAME = "_Trip General";

function sanitizeFolderName(name: string, fallback: string): string {
  const cleaned = name.replace(/[<>:"/\\|?*\x00-\x1F]/g, " ").replace(/\s+/g, " ").trim();
  return cleaned.length > 0 ? cleaned.slice(0, 120) : fallback;
}

async function isFolderValid(accessToken: string, folderId: string | null | undefined): Promise<boolean> {
  if (!folderId) return false;
  const meta = await getDriveFileMetadata(accessToken, folderId, "id,trashed,mimeType");
  return Boolean(
    meta &&
      !meta.trashed &&
      meta.mimeType === "application/vnd.google-apps.folder"
  );
}

async function ensureSingleFolder(input: {
  accessToken: string;
  cachedFolderId?: string | null;
  parentId?: string | null;
  name: string;
  kotoType: string;
  kotoId: string;
}): Promise<string> {
  if (await isFolderValid(input.accessToken, input.cachedFolderId)) {
    return input.cachedFolderId as string;
  }

  const existing = await findDriveFolder({
    accessToken: input.accessToken,
    parentId: input.parentId,
    name: input.name,
    kotoType: input.kotoType,
    kotoId: input.kotoId,
  });

  if (existing && !existing.trashed) {
    return existing.id;
  }

  const created = await createDriveFolder({
    accessToken: input.accessToken,
    parentId: input.parentId,
    name: input.name,
    appProperties: {
      kotoType: input.kotoType,
      kotoId: input.kotoId,
    },
  });

  return created.id;
}

export async function ensureKotoRootFolder(input: {
  supabase: SupabaseClient;
  userId: string;
  accessToken?: string;
  cachedRootFolderId?: string | null;
}): Promise<string> {
  let accessToken = input.accessToken;
  let cachedRootFolderId = input.cachedRootFolderId;

  if (!accessToken) {
    const tokenInfo = await getValidAccessToken(input.supabase, input.userId);
    accessToken = tokenInfo.accessToken;
    cachedRootFolderId = cachedRootFolderId ?? tokenInfo.connection.root_folder_id;
  }

  const rootId = await ensureSingleFolder({
    accessToken,
    cachedFolderId: cachedRootFolderId,
    parentId: null,
    name: KOTO_ROOT_FOLDER_NAME,
    kotoType: "root",
    kotoId: input.userId,
  });

  if (rootId !== cachedRootFolderId) {
    await input.supabase
      .from("user_cloud_connections")
      .update({ root_folder_id: rootId })
      .eq("user_id", input.userId)
      .eq("provider", "google_drive");
  }

  return rootId;
}

export interface EnsureFolderChainResult {
  rootFolderId: string;
  tripFolderId: string;
  destinationFolderId: string | null;
  placeFolderId: string | null;
  targetFolderId: string;
  targetFolderWebUrl: string;
  folderPathLabel: string;
}

/**
 * Idempotently ensures the Drive folder chain:
 * `Koto Trips` -> `{trip.title}` -> `{destination.name || '_Trip General'}` -> `{placeBlock.title}`.
 * Verifies cached `drive_folder_id` values aren't trashed and recreates cleanly if deleted.
 */
export async function ensureFolderChain(input: {
  supabase: SupabaseClient;
  userId: string;
  trip: Pick<TripRow, "id" | "title" | "drive_folder_id">;
  destination?: Pick<DestinationRow, "id" | "name" | "drive_folder_id"> | null;
  placeBlock?: Pick<PlaceBlockRow, "id" | "title" | "drive_folder_id"> | null;
}): Promise<EnsureFolderChainResult> {
  const { accessToken, connection } = await getValidAccessToken(input.supabase, input.userId);

  const rootFolderId = await ensureKotoRootFolder({
    supabase: input.supabase,
    userId: input.userId,
    accessToken,
    cachedRootFolderId: connection.root_folder_id,
  });

  const tripName = sanitizeFolderName(input.trip.title, "Untitled Trip");
  const tripFolderId = await ensureSingleFolder({
    accessToken,
    cachedFolderId: input.trip.drive_folder_id,
    parentId: rootFolderId,
    name: tripName,
    kotoType: "trip",
    kotoId: input.trip.id,
  });

  if (tripFolderId !== input.trip.drive_folder_id) {
    await input.supabase
      .from("trips")
      .update({ drive_folder_id: tripFolderId })
      .eq("id", input.trip.id);
  }

  const pathParts = ["Drive", KOTO_ROOT_FOLDER_NAME, tripName];
  let destinationFolderId: string | null = null;
  let parentForPlace = tripFolderId;

  if (input.destination) {
    const destName = sanitizeFolderName(input.destination.name, GENERAL_DESTINATION_FOLDER_NAME);
    destinationFolderId = await ensureSingleFolder({
      accessToken,
      cachedFolderId: input.destination.drive_folder_id,
      parentId: tripFolderId,
      name: destName,
      kotoType: "destination",
      kotoId: input.destination.id,
    });

    if (destinationFolderId !== input.destination.drive_folder_id) {
      await input.supabase
        .from("destinations")
        .update({ drive_folder_id: destinationFolderId })
        .eq("id", input.destination.id);
    }

    pathParts.push(destName);
    parentForPlace = destinationFolderId;
  } else if (input.placeBlock) {
    const generalFolderId = await ensureSingleFolder({
      accessToken,
      cachedFolderId: null,
      parentId: tripFolderId,
      name: GENERAL_DESTINATION_FOLDER_NAME,
      kotoType: "trip_general",
      kotoId: input.trip.id,
    });
    pathParts.push(GENERAL_DESTINATION_FOLDER_NAME);
    parentForPlace = generalFolderId;
  }

  let placeFolderId: string | null = null;
  if (input.placeBlock) {
    const placeName = sanitizeFolderName(input.placeBlock.title, "Place Photos");
    placeFolderId = await ensureSingleFolder({
      accessToken,
      cachedFolderId: input.placeBlock.drive_folder_id,
      parentId: parentForPlace,
      name: placeName,
      kotoType: "place_block",
      kotoId: input.placeBlock.id,
    });

    if (placeFolderId !== input.placeBlock.drive_folder_id) {
      await input.supabase
        .from("place_blocks")
        .update({ drive_folder_id: placeFolderId })
        .eq("id", input.placeBlock.id);
    }

    pathParts.push(placeName);
  }

  const targetFolderId = placeFolderId ?? destinationFolderId ?? tripFolderId;

  return {
    rootFolderId,
    tripFolderId,
    destinationFolderId,
    placeFolderId,
    targetFolderId,
    targetFolderWebUrl: `https://drive.google.com/drive/folders/${targetFolderId}`,
    folderPathLabel: pathParts.join(" › "),
  };
}

/**
 * Lists image files inside a Koto-created Drive folder and upserts any newly added
 * photos into `trip_photos`.
 */
export async function syncDriveFolder(input: {
  supabase: SupabaseClient;
  userId: string;
  tripId: string;
  folderId: string;
  destinationId?: string | null;
  dayId?: string | null;
  placeBlockId?: string | null;
}): Promise<{ syncedCount: number; photos: TripPhotoRow[] }> {
  const { accessToken } = await getValidAccessToken(input.supabase, input.userId);

  const allFiles = [];
  let pageToken: string | undefined;
  do {
    const page = await listDriveImagesInFolder({
      accessToken,
      folderId: input.folderId,
      pageToken,
    });
    allFiles.push(...page.files);
    pageToken = page.nextPageToken;
  } while (pageToken);

  if (allFiles.length === 0) {
    return { syncedCount: 0, photos: [] };
  }

  const rowsToUpsert = allFiles.map((file) => ({
    trip_id: input.tripId,
    destination_id: input.destinationId ?? null,
    day_id: input.dayId ?? null,
    place_block_id: input.placeBlockId ?? null,
    owner_user_id: input.userId,
    drive_file_id: file.id,
    drive_folder_id: input.folderId,
    drive_web_view_link:
      file.webViewLink ?? `https://drive.google.com/file/d/${file.id}/view`,
    file_name: file.name,
    mime_type: file.mimeType,
    size_bytes: file.size ? Number(file.size) : null,
    width: file.imageMediaMetadata?.width ?? null,
    height: file.imageMediaMetadata?.height ?? null,
    taken_at: file.imageMediaMetadata?.time ?? file.createdTime ?? null,
  }));

  const { data, error } = await input.supabase
    .from("trip_photos")
    .upsert(rowsToUpsert, {
      onConflict: "trip_id,drive_file_id",
      ignoreDuplicates: false,
    })
    .select("*");

  if (error) {
    throw new Error(error.message);
  }

  const photos = (data ?? []) as TripPhotoRow[];
  return {
    syncedCount: photos.length,
    photos,
  };
}
