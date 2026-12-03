export default {
  layout: 'pakiet.njk',
  permalink: (data) => `/pakiety-zabiegowe/pakiety-dla-${data.kategoria === 'niego' ? 'niego' : 'niej'}/${data.page.fileSlug}/`,
};
