export interface BrandTheme {
  mode: 'commercial' | 'institutional';
  gameTitle: string;
  facilityName: string;
  locationLabel: string;
  dispatchLabel: string;
  switchboardName: string;
  vadDeviceName: string;
  bays: [string, string, string, string];
  baySubtitles: [string, string, string, string];
  disclaimer: string;
  emergencyGuidance: string;
  debriefFootnote: string;
}
