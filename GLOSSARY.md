# Kanban Management

A multi-user kanban app: people organise work as Cards moving through Columns on shared Boards.

## Language

### Structure

**Board**:
A named space holding Columns, Cards and Labels, shared by the people who have access to it.
_Avoid_: Project, workspace

**Column**:
An ordered stage within a Board that holds Cards.
_Avoid_: List, lane, status, stage

**Card**:
A single unit of work that lives in exactly one Column at a time.
_Avoid_: Task, ticket, item

**Label**:
A named, coloured category defined on one Board and attachable to that Board's Cards.
_Avoid_: Tag

**Position**:
The place of a Column within its Board, or of a Card within its Column.
_Avoid_: Order, index, rank

### Changes

**Move**:
Changing a Card's Column and/or Position, or a Column's Position.
_Avoid_: Drag, reorder (as domain terms)

**Edit**:
Changing any field of a Board, Column, Card or Label other than its Position or Column.
_Avoid_: Update, modify

### People

**User**:
A person who can sign in to the app.
_Avoid_: Account, profile

**Board Member**:
A User who has access to a Board, whatever their role.
_Avoid_: Member (alone), collaborator, participant

**Owner**:
The one Board Member who created the Board and alone may delete it or add and remove Board Members.
_Avoid_: Admin, creator

**Editor**:
A Board Member who is not the Owner; may Edit and Move everything on the Board.
_Avoid_: Member, contributor

**Add Board Member**:
The Owner granting an existing User access to a Board, effective immediately with nothing to accept.
_Avoid_: Invite, share

**Assignee**:
The Board Member responsible for a Card; a Card has at most one.
_Avoid_: Owner (of a card), responsible
