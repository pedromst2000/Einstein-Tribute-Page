/**
 * A documentary shown in the Documentaries slider (src/data/data.json)
 * The description is translated (i18n key: documentaries.videos.<id>)
 */
export type Documentary = {
  id: string;
  youtubeId: string;
  title: string;
  channel: string;
};
