/** granite appName과 동일 */
export const APP_NAME = 'mybiorhythm';

/** localStorage 키 프리픽스 */
export const STORAGE_PREFIX = 'biorhythm.';
export const STORAGE_BIRTH = `${STORAGE_PREFIX}birth`;
/** 연속 확인 기록: `${마지막방문 YYYY-MM-DD}|${연속일수}` */
export const STORAGE_VISIT = `${STORAGE_PREFIX}visit`;

/** 공유 딥링크 */
export const DEEP_LINK = `intoss://${APP_NAME}`;
