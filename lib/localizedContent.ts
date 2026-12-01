import { loadUiLanguage } from "./appSettings";
import { loadLocalizedIndex, type ContentIndex } from "./content";

/**
 * The interpretation library in the installation's language — Hebrew
 * entries where they have been written, English for the rest (see
 * `loadLocalizedIndex`). Views and routes pass this to the resolvers, so
 * what a page shows and what an AI prompt is given follow the same
 * language setting as the interface.
 *
 * Kept apart from lib/content.ts, which must stay free of the database.
 */
export async function contentIndexForUi(): Promise<ContentIndex> {
  return loadLocalizedIndex(await loadUiLanguage());
}
