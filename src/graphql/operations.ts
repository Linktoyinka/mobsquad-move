import { gql, type TypedDocumentNode } from '@apollo/client';
import type { DocumentStatus, Office, StepKey, StepStatus, Verdict } from '@/domain/types';

/** Shapes the client reads. Kept next to the documents so a field change is one edit. */

export interface StepView {
  key: StepKey;
  label: string;
  status: StepStatus;
  doneOn: string | null;
  targetOn: string | null;
}

export interface CoverageView {
  verdict: Verdict;
  marginDays: number;
  daysAtRisk: number;
  workFromCanadaBy: string;
  confirmed: boolean;
}

export interface MoveSummary {
  id: string;
  engineer: { name: string; role: string };
  office: Office;
  usStatus: { visaType: string; expiresOn: string; expired: boolean };
  permitFiled: boolean;
  permitFilingOn: string;
  permitWindow: { earliest: string; latest: string };
  currentStep: StepView | null;
  coverage: CoverageView;
}

export interface NoteView {
  id: string;
  on: string;
  author: string;
  text: string;
}

export interface DocumentView {
  id: string;
  name: string;
  status: DocumentStatus;
  updatedOn: string | null;
  fileName: string | null;
}

export interface MoveDetail extends MoveSummary {
  steps: StepView[];
  notes: NoteView[];
  documents: DocumentView[];
}

const STEP_FIELDS = gql`
  fragment StepFields on Step {
    key
    label
    status
    doneOn
    targetOn
  }
`;

export const MOVE_SUMMARY = gql`
  fragment MoveSummaryFields on Move {
    id
    engineer {
      name
      role
    }
    office
    usStatus {
      visaType
      expiresOn
      expired
    }
    permitFiled
    permitFilingOn
    permitWindow {
      earliest
      latest
    }
    currentStep {
      ...StepFields
    }
    coverage {
      verdict
      marginDays
      daysAtRisk
      workFromCanadaBy
      confirmed
    }
  }
  ${STEP_FIELDS}
`;

export const MOVE_DETAIL = gql`
  fragment MoveDetailFields on Move {
    ...MoveSummaryFields
    steps {
      ...StepFields
    }
    notes {
      id
      on
      author
      text
    }
    documents {
      id
      name
      status
      updatedOn
      fileName
    }
  }
  ${MOVE_SUMMARY}
`;

export const MOVES_BOARD: TypedDocumentNode<
  { today: string; moves: MoveSummary[] },
  Record<string, never>
> = gql`
  query MovesBoard {
    today
    moves {
      ...MoveSummaryFields
    }
  }
  ${MOVE_SUMMARY}
`;

export const MOVE_BY_ID: TypedDocumentNode<
  { today: string; move: MoveDetail | null },
  { id: string }
> = gql`
  query MoveById($id: ID!) {
    today
    move(id: $id) {
      ...MoveDetailFields
    }
  }
  ${MOVE_DETAIL}
`;

export const MARK_STEP_DONE: TypedDocumentNode<
  { markStepDone: MoveDetail },
  { moveId: string; step: StepKey }
> = gql`
  mutation MarkStepDone($moveId: ID!, $step: StepKey!) {
    markStepDone(moveId: $moveId, step: $step) {
      ...MoveDetailFields
    }
  }
  ${MOVE_DETAIL}
`;

export const ADD_NOTE: TypedDocumentNode<
  { addNote: Pick<MoveDetail, 'id' | 'notes'> },
  { moveId: string; text: string; on?: string | null }
> = gql`
  mutation AddNote($moveId: ID!, $text: String!, $on: Date) {
    addNote(moveId: $moveId, text: $text, on: $on) {
      id
      notes {
        id
        on
        author
        text
      }
    }
  }
`;

export interface PlanInputVars {
  usVisaExpiry: string;
  permitFilingOn: string;
  office: Office;
}

export interface PlanView extends PlanInputVars {
  window: { earliest: string; latest: string };
  latestSafeFilingOn: string;
  marginDays: number;
  daysAtRisk: number;
  verdict: Verdict;
  recommendation: string;
}

export const PLAN_MOVE: TypedDocumentNode<
  { today: string; planMove: PlanView },
  { input: PlanInputVars }
> = gql`
  query PlanMove($input: PlanInput!) {
    today
    planMove(input: $input) {
      usVisaExpiry
      permitFilingOn
      office
      window {
        earliest
        latest
      }
      latestSafeFilingOn
      marginDays
      daysAtRisk
      verdict
      recommendation
    }
  }
`;

export interface AddMoveVars extends PlanInputVars {
  engineerName: string;
  role: string;
  visaType: string;
}

export const ADD_MOVE: TypedDocumentNode<{ addMove: MoveDetail }, { input: AddMoveVars }> = gql`
  mutation AddMove($input: AddMoveInput!) {
    addMove(input: $input) {
      ...MoveDetailFields
    }
  }
  ${MOVE_DETAIL}
`;

export const MY_MOVE: TypedDocumentNode<
  { today: string; myMove: MoveDetail },
  Record<string, never>
> = gql`
  query MyMove {
    today
    myMove {
      ...MoveDetailFields
    }
  }
  ${MOVE_DETAIL}
`;

export const SUBMIT_DOCUMENT: TypedDocumentNode<
  { submitDocument: Pick<MoveDetail, 'id' | 'documents'> },
  { documentId: string; fileName: string }
> = gql`
  mutation SubmitDocument($documentId: ID!, $fileName: String!) {
    submitDocument(documentId: $documentId, fileName: $fileName) {
      id
      documents {
        id
        name
        status
        updatedOn
        fileName
      }
    }
  }
`;
