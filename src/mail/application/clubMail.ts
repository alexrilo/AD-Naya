export type Connection = { email?: string | null; setup?: boolean; revocationPending?: boolean; error?: string }
export interface ClubMail {
  status(): Promise<Connection>
  start(): Promise<Connection>
  disconnect(): Promise<Connection>
  complete(): Promise<Connection> | null
}
