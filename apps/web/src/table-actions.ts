import type { ClientGameAction } from "@31/protocol";
import { sendClientMessage } from "./game-connection";
import { getControls } from "./get-controls";
import { SERVER_ERROR_MESSAGES } from "./messages";
import {
    markAwaitingServer,
    selectCard,
    showToast,
    useSession,
} from "./use-session";

class TableActions {
    static discardSelected() {
        const { selectedCardId } = useSession.getState();

        if (selectedCardId !== undefined && currentControls().canDiscard) {
            discardCard(selectedCardId);
        }
    }

    static knock() {
        if (currentControls().canKnock) {
            sendAction({ type: "knock" });
        }
    }

    static tapDeck() {
        if (currentControls().canDraw) {
            sendAction({ type: "drawFromDeck" });
        }
    }

    static tapDiscardPile() {
        const controls = currentControls();
        const { selectedCardId } = useSession.getState();

        if (controls.canDraw) {
            sendAction({ type: "drawFromDiscard" });

            return;
        }

        if (controls.canDiscard && selectedCardId !== undefined) {
            discardCard(selectedCardId);
        }
    }

    static tapHandCard(cardId: string) {
        const controls = currentControls();

        if (!controls.canDiscard) {
            return;
        }

        if (cardId === controls.lockedCardId) {
            showToast(SERVER_ERROR_MESSAGES.cannotRediscard);

            return;
        }

        if (useSession.getState().selectedCardId === cardId) {
            discardCard(cardId);

            return;
        }

        selectCard(cardId);
    }
}

const discardCard = (cardId: string) => {
    selectCard(undefined);
    sendAction({ cardId, type: "discard" });
};

const sendAction = (action: ClientGameAction) => {
    if (sendClientMessage({ action, type: "action" })) {
        markAwaitingServer();
    }
};

const currentControls = () => {
    const state = useSession.getState();

    return getControls(state.displayedRoom, state);
};

export { TableActions };
