import type { Office, StepKey } from '@/domain/types';
import { OFFICE_NAMES } from '@/domain/types';

/** What each step means for the engineer, in their words: the "what's next" card. */
export function stepGuidance(step: StepKey, office: Office): string {
  const city = OFFICE_NAMES[office];
  switch (step) {
    case 'APPLICATION_RECEIVED':
      return 'MobSquad is reviewing your CV.';
    case 'VIDEO_INTERVIEW':
      return 'Complete your video interview using the link in your invitation email.';
    case 'CODE_TEST':
      return 'Complete the code test from your invitation email.';
    case 'JOINED_ROSTER':
      return 'Sign your offer letter to join the roster.';
    case 'PERMIT_FILED':
      return 'MobSquad files your work permit application. Send any document still needed below so nothing holds it up.';
    case 'PERMIT_APPROVED':
      return 'Your work permit application is being processed. Nothing is needed from you unless MobSquad asks.';
    case 'LANDED':
      return `Your permit is approved. Plan your arrival in ${city}.`;
    case 'FIRST_DAY':
      return `Start working from the ${city} office.`;
    case 'PR_FILED':
      return 'MobSquad prepares your permanent residence application with you.';
    case 'PR_APPROVED':
      return 'Permanent residence comes about two years after you arrive.';
  }
}
