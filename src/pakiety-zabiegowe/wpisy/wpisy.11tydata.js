// Każdy plik .md w tym folderze to jeden pakiet: /pakiety-zabiegowe/pakiety-dla-<kategoria>/<nazwa-pliku>/
export default {
  layout: 'pakiet.njk',
  permalink: (data) => `/pakiety-zabiegowe/pakiety-dla-${data.kategoria === 'niego' ? 'niego' : 'niej'}/${data.page.fileSlug}/`,
};
