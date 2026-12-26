// Every fact about the wedding lives here, taken from the paper invitation.
export const wedding = {
  date: '2027-01-16T09:00:00+01:00',
  music: './melodie.m4a', // the couple's song
  musicFrom: 15, // seconds: where playback starts, a few seconds of beat before the voice (try ?from=18 in the address to test)
  musicLoop: 18, // seconds: where it comes back to when the song ends, so the beat is heard only once
  rsvpDeadline: { fr: '3 janvier 2027', en: '3 January 2027' },
  // at = [latitude, longitude], from Google Maps; site = the name on the map pin. cal = start/end for the guests' calendars; the ends are estimates.
  ceremonies: [
    { id: 'trad', day: 'fri', time: '14:00', from: true, at: [3.0561126, 10.2878239], zoom: 13, site: 'Grand-Zambi', cal: '20270115T140000/20270115T180000', place: 'Grand-Zambi', area: { fr: 'Arrondissement de Bipindi', en: 'Bipindi district' } },
    { id: 'civil', day: 'sat', time: '9:00', at: [2.9555896, 9.9281382], zoom: 15, site: 'Mairie de Kribi 2e', cal: '20270116T090000/20270116T110000', place: 'Mairie de Kribi 2e', area: { fr: 'Kribi', en: 'Kribi' } },
    { id: 'church', day: 'sat', time: '13:00', at: [2.9357536, 9.9109799], zoom: 15, site: 'Centre pastoral Saint-Joseph', cal: '20270116T130000/20270116T160000', place: 'Chapelle du Centre pastoral Saint-Joseph', area: { fr: 'Kribi, suivie d’un vin d’honneur', en: 'Kribi, followed by a drinks reception' } },
    { id: 'party', day: 'sat', time: '20:00', at: [2.9357536, 9.9109799], cal: '20270116T200000/20270117T020000', place: 'Salle des fêtes du Centre pastoral', area: { fr: 'Centre pastoral Saint-Joseph, Kribi', en: 'Centre pastoral Saint-Joseph, Kribi' } },
  ],
  momo: [
    { id: 'mtn', label: 'MTN MoMo', number: '679737533', name: 'Jacques MBOURI' },
    { id: 'orange', label: 'Orange Money', number: '699127903', name: 'Sidoine NGUIONZA' },
  ],
  contacts: ['699127903', '696561500'], // { name: '...', phone: '6XXXXXXXX' }
  gallery: [
    { src: 'heart-blue', pos: '50% 40%', fr: 'Un cœur devant les chutes', en: 'A heart by the falls' },
    { src: 'kribi-look', pos: '45% 50%', fr: 'Une noix de coco pour deux', en: 'One coconut for two' },
    { src: 'river-stand', pos: '50% 30%', fr: 'Les pieds dans l’eau', en: 'Feet in the water' },
    { src: 'carry', pos: '60% 50%', fr: 'Portée par l’amour', en: 'Swept off her feet' },
    { src: 'point', pos: '50% 60%', fr: 'Regarder dans la même direction', en: 'Looking the same way' },
    { src: 'coconut', pos: '50% 60%', fr: 'À la vôtre', en: 'Cheers' },
    { src: 'heart-mono', pos: '40% 50%', fr: 'Rien que nous', en: 'Just the two of us' },
    { src: 'walk', pos: '60% 60%', fr: 'Et nous voilà partis', en: 'And off we go' },
  ],
};
