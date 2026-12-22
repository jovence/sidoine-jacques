// Every fact about the wedding lives here. Anything left at null shows as "à confirmer" on the site.
export const wedding = {
  date: '2027-01-16T00:00:00+01:00',
  music: './melodie.mp3', // original placeholder melody, replace with the couple's song
  rsvpDeadline: null, // { fr: '8 janvier', en: '8 January' }
  ceremonies: [
    // time: '10h00', place: 'Mairie de ...', area: 'Quartier, ville', map: 'text to search in Google Maps'
    { id: 'civil', time: null, place: null, area: null, map: null },
    { id: 'church', time: null, place: null, area: null, map: null },
    { id: 'party', time: null, place: null, area: null, map: null },
  ],
  momo: [
    { id: 'mtn', label: 'MTN MoMo', number: null, name: null },
    { id: 'orange', label: 'Orange Money', number: null, name: null },
  ],
  contacts: [], // { name: '...', phone: '6XXXXXXXX' }
  // Three columns on a computer, two on a phone. "tall" sets the shape of the photo.
  gallery: [
    { src: 'heart-blue', tall: 1.4, fr: 'Un cœur devant les chutes', en: 'A heart by the falls' },
    { src: 'carry', tall: 0.8, fr: 'Portée par l’amour', en: 'Swept off her feet' },
    { src: 'point', tall: 1.3, fr: 'Regarder dans la même direction', en: 'Looking the same way' },
    { src: 'kribi-look', tall: 0.8, fr: 'Une noix de coco pour deux', en: 'One coconut for two' },
    { src: 'river-stand', tall: 1.4, fr: 'Les pieds dans l’eau', en: 'Feet in the water' },
    { src: 'coconut', tall: 1.05, fr: 'À la vôtre', en: 'Cheers' },
    { src: 'heart-mono', tall: 1.2, fr: 'Rien que nous', en: 'Just the two of us' },
    { src: 'river-smile', tall: 1.3, fr: 'Sous le même soleil', en: 'Under the same sun' },
    { src: 'walk', tall: 1.35, fr: 'Et nous voilà partis', en: 'And off we go' },
  ],
};
