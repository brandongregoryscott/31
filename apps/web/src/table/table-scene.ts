import type { EventView } from "@31/engine";
import type { RoomView } from "@31/protocol";
import type { Application } from "pixi.js";
import { gsap } from "gsap";
import { Container, Graphics, Rectangle } from "pixi.js";
import { summarizeHand } from "../hand-summary";
import { CardSprite } from "./card-sprite";
import { CardTextures, INK, PAPER } from "./card-textures";
import { destroyChildren } from "./destroy-children";
import { EventAnimator } from "./event-animator";
import { makeButton } from "./make-button";
import { readSafeArea } from "./read-safe-area";
import { TableCards } from "./table-cards";
import {
    CARD_HEIGHT,
    CARD_WIDTH,
    computeLayout,
    DECK_STACK_STEP,
    deckStackCount,
    deckStackWidth,
    MAX_DECK_STACK,
} from "./table-layout";

type TableHandlers = {
    onDeckTap: () => void;
    onDiscardTap: () => void;
    onHandCardTap: (cardId: string) => void;
};

class TableScene {
    readonly #animator: EventAnimator;

    readonly #app: Application;

    readonly #cards: TableCards;

    readonly #deckSlot = new Graphics();

    readonly #deckStack = new Container();

    readonly #discardSlot = new Graphics();

    readonly #effectLayer = new Container();

    readonly #handlers: TableHandlers;

    readonly #marks = new Graphics();

    readonly #textures: CardTextures;

    readonly table = new Container();

    #resolvePlay?: () => void;

    #room?: RoomView;

    #timeline?: gsap.core.Timeline;

    constructor(app: Application, handlers: TableHandlers) {
        this.#app = app;
        this.#handlers = handlers;
        this.#textures = new CardTextures(app.renderer);
        this.#cards = new TableCards(this.#textures, handlers.onHandCardTap);
        this.#animator = new EventAnimator(
            this.#cards,
            this.#deckStack,
            this.#effectLayer
        );

        // Bottom card first, so the top card is drawn last and sits on the slot.
        for (let depth = MAX_DECK_STACK - 1; depth >= 0; depth--) {
            const sprite = new CardSprite(this.#textures);

            sprite.position.set(depth * DECK_STACK_STEP, 0);
            this.#deckStack.addChild(sprite);
        }

        makeButton(this.#deckSlot, () => this.#handlers.onDeckTap());

        makeButton(this.#discardSlot, () => this.#handlers.onDiscardTap());

        this.table.addChild(
            this.#deckSlot,
            this.#discardSlot,
            this.#deckStack,
            this.#cards.layer,
            this.#marks,
            this.#effectLayer
        );
        app.stage.addChild(this.table);
        drawSlot(this.#deckSlot);
        drawSlot(this.#discardSlot);
        this.#setPilesVisible(false);
    }

    destroy() {
        this.#stop();
        this.table.destroy({ children: true });
        this.#textures.destroy();
    }

    finish() {
        this.#timeline?.progress(1, false);
    }

    play(events: EventView[], room: RoomView): Promise<void> {
        this.#stop();

        const { game } = room;

        if (game === undefined) {
            return Promise.resolve();
        }

        this.#prepare(room);
        this.#marks.clear();

        const timeline = gsap.timeline({ paused: true });

        for (const event of events) {
            this.#animator.animate(timeline, event, game, room.viewerId);
        }

        timeline.to({}, { duration: 0.05 });
        this.#timeline = timeline;

        return new Promise((resolve) => {
            this.#resolvePlay = resolve;

            timeline.eventCallback("onComplete", () => this.#finishPlay());

            if (document.hidden) {
                this.finish();
            } else {
                timeline.play();
            }
        });
    }

    resize() {
        if (this.#timeline === undefined) {
            this.sync(this.#room);
        }
    }

    select(cardId: string | undefined) {
        this.#cards.selectedCardId = cardId;

        const viewerId = this.#room?.viewerId;

        if (this.#timeline !== undefined || viewerId === undefined) {
            return;
        }

        const seat = this.#cards.layout?.seats.get(viewerId);
        const hand = this.#cards.hands.get(viewerId) ?? [];

        if (seat === undefined) {
            return;
        }

        hand.forEach((sprite, index) => {
            const target = this.#cards.handTarget(
                seat,
                sprite,
                index,
                hand.length
            );

            this.#cards.settle(sprite, seat);
            gsap.to(sprite, {
                duration: 0.15,
                ease: "power2.out",
                y: target.y,
            });
        });

        this.#renderMarks();
    }

    sync(room: RoomView | undefined) {
        this.#stop();
        this.#room = room;
        this.#cards.viewerId = room?.viewerId;
        this.#cards.clear();
        destroyChildren(this.#effectLayer);

        const game = room?.game;

        if (room === undefined || game === undefined) {
            this.#setPilesVisible(false);
            this.#marks.clear();

            return;
        }

        this.#prepare(room);

        for (const player of game.players) {
            const sprites = (
                player.id === room.viewerId
                    ? game.hand
                    : Array.from({ length: player.handSize }, () => undefined)
            ).map((card) => this.#cards.create(card, player.id));

            this.#cards.hands.set(player.id, sprites);
            this.#cards.placeHand(player.id);
        }

        if (game.discardTop !== undefined) {
            this.#cards.discardTop = this.#cards.createPileCard(
                game.discardTop
            );
        }

        this.#renderMarks();
    }

    #finishPlay() {
        const resolve = this.#resolvePlay;

        this.#resolvePlay = undefined;
        this.#timeline = undefined;
        resolve?.();
    }

    #prepare(room: RoomView) {
        const { game } = room;

        if (game === undefined) {
            return;
        }

        const { height, width } = this.#app.screen;
        const layout = computeLayout(
            {
                density: window.devicePixelRatio,
                height,
                insets: readSafeArea(),
                width,
            },
            game.players.map((player) => player.id),
            room.viewerId
        );

        this.#cards.layout = layout;
        this.table.position.set(layout.origin.x, layout.origin.y);
        this.table.scale.set(layout.unit);
        this.#deckSlot.position.set(layout.deck.x, layout.deck.y);
        // The whole stack is tappable, not just its top card.
        this.#deckSlot.hitArea = new Rectangle(
            -CARD_WIDTH / 2,
            -CARD_HEIGHT / 2,
            CARD_WIDTH + deckStackWidth(game.deckSize),
            CARD_HEIGHT
        );
        this.#discardSlot.position.set(layout.discard.x, layout.discard.y);
        this.#deckStack.position.set(layout.deck.x, layout.deck.y);
        this.#deckStack.visible = game.deckSize > 0;

        this.#deckStack.children.forEach((sprite, index) => {
            sprite.visible =
                index >= MAX_DECK_STACK - deckStackCount(game.deckSize);
        });

        this.#setPilesVisible(true);
    }

    // Underlines the cards that make up the total, and locks the card that was
    // just taken from the discard pile, since it can't be thrown straight back.
    #renderMarks() {
        this.#marks.clear();

        const game = this.#room?.game;
        const viewerId = this.#room?.viewerId ?? "";
        const seat = this.#cards.layout?.seats.get(viewerId);
        const hand = this.#cards.hands.get(viewerId) ?? [];

        if (game === undefined || seat === undefined) {
            return;
        }

        const counting =
            summarizeHand(game.hand, this.#cards.selectedCardId)?.countingIds ??
            [];
        const lockedId =
            game.drawn?.source === "discard" ? game.drawn.cardId : undefined;

        hand.forEach((sprite, index) => {
            const { x, y } = this.#cards.handTarget(
                seat,
                sprite,
                index,
                hand.length
            );
            const cardId = sprite.card?.id;

            if (cardId !== undefined && counting.includes(cardId)) {
                this.#marks
                    .rect(x - 10, y + CARD_HEIGHT / 2 + 3, 20, 2)
                    .fill(INK);
            }

            if (cardId !== undefined && cardId === lockedId) {
                this.#marks
                    .rect(x + 7, y - 21, 7, 6)
                    .rect(x + 8, y - 24, 5, 1)
                    .rect(x + 8, y - 23, 1, 2)
                    .rect(x + 12, y - 23, 1, 2)
                    .fill(INK);
            }
        });
    }

    #setPilesVisible(visible: boolean) {
        this.#deckSlot.visible = visible;
        this.#discardSlot.visible = visible;
        this.#deckStack.visible = visible && this.#deckStack.visible;
    }

    #stop() {
        const timeline = this.#timeline;

        this.#timeline = undefined;
        timeline?.kill();
        this.#finishPlay();
    }
}

const drawSlot = (graphics: Graphics) => {
    graphics
        .rect(-CARD_WIDTH / 2, -CARD_HEIGHT / 2, CARD_WIDTH, CARD_HEIGHT)
        .fill(PAPER)
        .stroke({ alignment: 1, color: INK, width: 1 });
};

export type { TableHandlers };
export { TableScene };
