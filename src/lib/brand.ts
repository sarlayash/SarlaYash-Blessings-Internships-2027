const resolvedBase =
  typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
    ? import.meta.env.BASE_URL
    : '/';

export const OFFICIAL_BANNER_URL = `${resolvedBase}assets/aistudio/banner_offer_85a909aa.jpg`;
export const APP_LOGO_URL = `${resolvedBase}app-logo.png`;
export const INTRO_VIDEO_URL = `${resolvedBase}assets/sarlayash-intro-2027.mp4`;
