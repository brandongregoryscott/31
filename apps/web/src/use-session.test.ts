import { beforeEach, describe, expect, it } from "vitest";
import { buildRoom } from "./test-utils";
import {
    completeBatch,
    receiveEvents,
    receiveRoomUpdate,
    receiveSnapshot,
    resetSession,
    skipBacklog,
    useSession,
} from "./use-session";

describe("session store", () => {
    beforeEach(() => {
        resetSession();
    });

    it("displays a snapshot immediately", () => {
        const room = buildRoom();

        receiveSnapshot(room);

        expect(useSession.getState().displayedRoom).toBe(room);
    });

    it("keeps showing the previous room until queued events finish", () => {
        const first = buildRoom("alice", 1);
        const second = buildRoom("alice", 2);

        receiveSnapshot(first);

        receiveEvents([], second);

        expect(useSession.getState().displayedRoom).toBe(first);
        expect(useSession.getState().room).toBe(second);
    });

    it("advances the displayed room as each batch completes", () => {
        const first = buildRoom("alice", 1);
        const second = buildRoom("alice", 2);
        const third = buildRoom("alice", 3);

        receiveSnapshot(first);
        receiveEvents([], second);
        receiveEvents([], third);

        const [batch] = useSession.getState().queue;

        completeBatch(batch?.id ?? 0);

        expect(useSession.getState().displayedRoom).toBe(second);
        expect(useSession.getState().queue).toHaveLength(1);
    });

    it("holds room updates behind queued events", () => {
        const first = buildRoom("alice", 1);
        const second = buildRoom("alice", 2);
        const third = buildRoom("alice", 3);

        receiveSnapshot(first);
        receiveEvents([], second);

        receiveRoomUpdate(third);

        expect(useSession.getState().displayedRoom).toBe(first);
    });

    it("jumps to the latest room when skipping a backlog", () => {
        const first = buildRoom("alice", 1);
        const second = buildRoom("alice", 2);

        receiveSnapshot(first);
        receiveEvents([], second);

        skipBacklog();

        expect(useSession.getState().displayedRoom).toBe(second);
        expect(useSession.getState().queue).toHaveLength(0);
    });

    it("computes the clock offset from the server time", () => {
        const room = { ...buildRoom(), serverTime: Date.now() + 5000 };

        receiveSnapshot(room);

        expect(useSession.getState().clockOffsetMs).toBeGreaterThan(4000);
    });
});
