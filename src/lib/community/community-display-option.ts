export interface CommunityDisplayOption {
  value: string;
  label: string;
}

export interface CommunityCoverageOption extends CommunityDisplayOption {
  coverageLocalityIds: string[];
}
