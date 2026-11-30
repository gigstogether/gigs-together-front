import type { Community } from '@/lib/api-boundary-schemas';

export interface CommunityDisplayOption {
  value: string;
  label: string;
}

export interface CommunityGeographyOption extends CommunityDisplayOption {
  defaultLocality: Community['defaultLocality'];
  coverageLocalityIds: string[];
}
