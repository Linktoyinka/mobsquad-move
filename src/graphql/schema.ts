export const typeDefs = /* GraphQL */ `
  "A calendar date, YYYY-MM-DD."
  scalar Date

  enum Office {
    CALGARY
    VANCOUVER
    TORONTO
    HALIFAX
  }

  enum StepKey {
    APPLICATION_RECEIVED
    VIDEO_INTERVIEW
    CODE_TEST
    JOINED_ROSTER
    PERMIT_FILED
    PERMIT_APPROVED
    LANDED
    FIRST_DAY
    PR_FILED
    PR_APPROVED
  }

  enum StepStatus {
    DONE
    CURRENT
    UPCOMING
  }

  "How the US visa expiry compares with the date the engineer can work from Canada."
  enum Verdict {
    "Two weeks or more to spare."
    COVERED
    "Under two weeks to spare."
    TIGHT
    "The permit could arrive after the US visa ends."
    GAP
  }

  enum DocumentStatus {
    ACCEPTED
    IN_REVIEW
    NEEDED
  }

  enum MoveSort {
    EXPIRY_ASC
    EXPIRY_DESC
  }

  type Engineer {
    name: String!
    role: String!
  }

  type UsStatus {
    visaType: String!
    expiresOn: Date!
    expired: Boolean!
  }

  type Step {
    key: StepKey!
    label: String!
    status: StepStatus!
    doneOn: Date
    "Projected date for a step not done yet."
    targetOn: Date
  }

  type Note {
    id: ID!
    on: Date!
    author: String!
    text: String!
  }

  type Document {
    id: ID!
    name: String!
    status: DocumentStatus!
    updatedOn: Date
    fileName: String
  }

  "The six to eight weeks a Canadian work permit takes from filing."
  type PermitWindow {
    earliest: Date!
    latest: Date!
  }

  type Coverage {
    verdict: Verdict!
    "Days from the permit (worst case) to the US visa expiry. Negative is a gap."
    marginDays: Int!
    daysAtRisk: Int!
    workFromCanadaBy: Date!
    "True once the permit is approved."
    confirmed: Boolean!
  }

  type Move {
    id: ID!
    client: String!
    engineer: Engineer!
    office: Office!
    usStatus: UsStatus!
    permitFiled: Boolean!
    permitFilingOn: Date!
    permitWindow: PermitWindow!
    currentStep: Step
    steps: [Step!]!
    coverage: Coverage!
    notes: [Note!]!
    documents: [Document!]!
    createdOn: Date!
  }

  type Plan {
    usVisaExpiry: Date!
    permitFilingOn: Date!
    office: Office!
    window: PermitWindow!
    latestSafeFilingOn: Date!
    marginDays: Int!
    daysAtRisk: Int!
    verdict: Verdict!
    recommendation: String!
  }

  input MoveFilter {
    verdict: Verdict
    office: Office
  }

  input PlanInput {
    usVisaExpiry: Date!
    permitFilingOn: Date!
    office: Office!
  }

  input AddMoveInput {
    engineerName: String!
    role: String!
    visaType: String!
    usVisaExpiry: Date!
    permitFilingOn: Date!
    office: Office!
  }

  type Query {
    "The server's date; every projection is relative to it."
    today: Date!
    "The signed-in client's moves (the sample client in this demo)."
    moves(filter: MoveFilter, sort: MoveSort = EXPIRY_ASC): [Move!]!
    move(id: ID!): Move
    "The signed-in engineer's own move (the sample engineer in this demo)."
    myMove: Move!
    planMove(input: PlanInput!): Plan!
  }

  type Mutation {
    "Marks the move's current step done today. Steps happen in order."
    markStepDone(moveId: ID!, step: StepKey!): Move!
    addNote(moveId: ID!, text: String!, on: Date): Move!
    "Creates a move from a gap plan; it starts at Application received."
    addMove(input: AddMoveInput!): Move!
    "The signed-in engineer sends a needed document. Only the file name is stored in this demo."
    submitDocument(documentId: ID!, fileName: String!): Move!
  }
`;
