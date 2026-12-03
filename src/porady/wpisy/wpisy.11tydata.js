// Każdy plik .md w tym folderze to jedna porada pod adresem /porady/<nazwa-pliku>/
export default {
  layout: 'porada.njk',
  permalink: (data) => `/porady/${data.page.fileSlug}/`,
};
