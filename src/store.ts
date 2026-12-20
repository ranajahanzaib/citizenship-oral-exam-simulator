import Dexie, { type Table } from "dexie";
import type { Session } from "./domain";
export type Mastery = {
  id: string;
  attempts: number;
  streak: number;
  last: number;
  due: number;
  correct: number;
};
class RoomDB extends Dexie {
  sessions!: Table<Session, string>;
  mastery!: Table<Mastery, string>;
  settings!: Table<{ key: string; value: unknown }, string>;
  constructor() {
    super("CivicsRoom");
    this.version(1).stores({
      sessions: "id,started",
      mastery: "id,due",
      settings: "key",
    });
  }
}
export const db = new RoomDB();
