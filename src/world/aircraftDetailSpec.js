// v13 lidmašīnas detaļu izmēri (bez three.js – lieto gan render/aircraftDetail.js, gan Node testi).

// Garenvirziena x' (no ieplūdes priekšas): ieplūde 0…0,9; fan cowl 0,9…2,4; C-duct 2,4…4,0; izplūde 3,9…5,3
export const ENGINE_SECTIONS = { inlet: [0, 0.9], fanCowl: [0.9, 2.4], cDuct: [2.4, 4.0], exhaust: [3.9, 5.3] };

// A320 kabīnes logi (u – no deguna, α – grādi no augšas): vējstikls W1, bīdāmais sānu logs W2, fiksētais sānu logs W3
export const COCKPIT_WINDOWS = {
  windshield: [[0.85, 4], [1.75, 4], [1.9, 42], [0.95, 52]],
  sliding: [[2.1, 44], [2.95, 46], [2.95, 72], [2.1, 70]],
  fixed: [[3.1, 47], [3.65, 52], [3.65, 64], [3.1, 70]],
};

// Spārnu vadības virsmu posmi gar platumu v (m no ass), A320 koordinātās.
export const CONTROL_SURFACES = {
  slats: [[2.3, 5.0], [6.7, 9.3], [9.4, 12.0], [12.1, 14.6], [14.7, 17.1]],
  spoilers: [[3.0, 4.9], [5.0, 6.9], [7.0, 8.8], [8.9, 10.7], [10.8, 12.6]],
  flaps: [[2.1, 6.2], [6.4, 12.8]],
  ailerons: [[13.0, 16.9]],
};
