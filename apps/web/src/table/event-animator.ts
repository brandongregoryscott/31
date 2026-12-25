import type { Card, EventView, GameView } from "@31/engine";
import type { gsap } from "gsap";
import type { Container } from "pixi.js";
import { isEmpty } from "lodash-es";
import type { CardSprite } from "./card-sprite";
import type { TableCards } from "./table-cards";
import type { Point } from "./table-layout";
import { addPopup } from "./add-popup";
import { MOVE_SECONDS } from "./move-seconds";

const HAND_SIZE = 3;

const DEAL_SECONDS = 0.24;

const DEAL_STAGGER_SECONDS = 0.08;

const KNOCK_SOUND_URL = "/knock.wav";

// Adds the animation for each game event to the end of a timeline.
class EventAnimator {
    readonly #cards: TableCards;

    readonly #deckStack: Container;

    readonly #effectLayer: Container;

    constructor(
        cards: TableCards,
        deckStack: Container,
        effectLayer: Container
    ) {
        this.#cards = cards;
        this.#deckStack = deckStack;
        this.#effectLayer = effectLayer;
    }

    animate(
        timeline: gsap.core.Timeline,
        event: EventView,
        game: GameView,
        viewerId: string
    ) {
        switch (event.type) {
            case "deckReshuffled": {
                const at = timeline.duration();

                timeline.to(
                    this.#deckStack,
                    { duration: 0.05, repeat: 5, x: "+=2", yoyo: true },
                    at
                );
                this.#popup(
                    timeline,
                    "Reshuffled",
                    this.#cards.layout?.deck,
                    at
                );
                break;
            }

            case "discarded":
                this.#animateDiscard(
                    timeline,
                    event.playerId,
                    event.card,
                    viewerId
                );
                break;
            case "drewFromDeck":
                this.#animateDrawFromDeck(timeline, event.playerId, event.card);
                break;
            case "drewFromDiscard":
                this.#animateDrawFromDiscard(
                    timeline,
                    event.playerId,
                    event.card,
                    game.discardTop,
                    viewerId
                );
                break;
            case "gameEnded":
                break;

            case "knocked": {
                const at = timeline.duration();
                const hand = this.#cards.hands.get(event.playerId) ?? [];

                if (!isEmpty(hand)) {
                    timeline.to(
                        hand,
                        { duration: 0.05, repeat: 5, x: "+=2", yoyo: true },
                        at
                    );
                }

                this.#popup(
                    timeline,
                    "Knock!",
                    this.#seatCenter(event.playerId),
                    at
                );
                timeline.call(playSound, [KNOCK_SOUND_URL], at);
                break;
            }

            case "playerEliminated":
                this.#popup(
                    timeline,
                    "Out!",
                    this.#seatCenter(event.playerId),
                    timeline.duration()
                );
                break;
            case "roundEnded":
                this.#animateRoundEnded(timeline, event.result);
                break;
            case "roundStarted":
                this.#animateRoundStarted(timeline, event, game, viewerId);
                break;
            case "turnTimedOut":
                this.#popup(
                    timeline,
                    "Time's up!",
                    this.#seatCenter(event.playerId),
                    timeline.duration()
                );
                break;
        }
    }

    #animateDiscard(
        timeline: gsap.core.Timeline,
        playerId: string,
        card: Card,
        viewerId: string
    ) {
        const hand = this.#cards.hands.get(playerId);
        const { layout } = this.#cards;

        if (hand === undefined || layout === undefined) {
            return;
        }

        const matchIndex = hand.findIndex(
            (sprite) => sprite.card?.id === card.id
        );
        const index =
            playerId === viewerId || matchIndex !== -1
                ? matchIndex
                : Math.floor(Math.random() * hand.length);
        const [sprite] = hand.splice(index === -1 ? hand.length - 1 : index, 1);

        if (sprite === undefined) {
            return;
        }

        makeInert(sprite);
        this.#cards.layer.addChild(sprite);

        const previousTop = this.#cards.discardTop;

        this.#cards.discardTop = sprite;

        const at = timeline.duration();

        timeline.call(() => lift(sprite), undefined, at);

        timeline.to(
            sprite,
            {
                duration: MOVE_SECONDS,
                ease: "power2.out",
                x: layout.discard.x,
                y: layout.discard.y,
            },
            at
        );

        if (sprite.card?.id !== card.id) {
            timeline.add(sprite.flip(card), at + MOVE_SECONDS * 0.3);
        }

        this.#cards.arrangeHand(timeline, playerId, at + 0.05);

        if (previousTop !== undefined) {
            timeline.call(
                () => previousTop.destroy(),
                undefined,
                at + MOVE_SECONDS
            );
        }
    }

    #animateDrawFromDeck(
        timeline: gsap.core.Timeline,
        playerId: string,
        card: Card | undefined
    ) {
        const hand = this.#cards.hands.get(playerId);

        if (hand === undefined) {
            return;
        }

        const seat = this.#cards.layout?.seats.get(playerId);
        const sprite = this.#cards.create(undefined, playerId);

        this.#cards.moveToDeck(sprite);

        if (seat !== undefined) {
            this.#cards.settle(sprite, seat);
        }

        sprite.visible = false;
        hand.push(sprite);

        const at = timeline.duration();

        timeline.set(sprite, { visible: true }, at);
        this.#cards.arrangeHand(timeline, playerId, at);

        if (card !== undefined) {
            timeline.add(sprite.flip(card), at + MOVE_SECONDS * 0.5);
        }
    }

    #animateDrawFromDiscard(
        timeline: gsap.core.Timeline,
        playerId: string,
        card: Card,
        nextTop: Card | undefined,
        viewerId: string
    ) {
        const hand = this.#cards.hands.get(playerId);

        if (hand === undefined) {
            return;
        }

        const sprite =
            this.#cards.discardTop ?? this.#cards.createPileCard(card);

        this.#cards.discardTop = undefined;
        this.#cards.layer.addChild(sprite);
        hand.push(sprite);

        if (playerId === viewerId) {
            this.#cards.makeTappable(sprite);
        }

        const at = timeline.duration();

        if (nextTop !== undefined) {
            const next = this.#cards.createPileCard(nextTop);

            next.alpha = 0;
            this.#cards.layer.addChildAt(next, 0);
            this.#cards.discardTop = next;
            timeline.to(next, { alpha: 1, duration: 0.2 }, at);
        }

        this.#cards.arrangeHand(timeline, playerId, at);

        if (playerId !== viewerId) {
            timeline.call(
                () => sprite.show(undefined),
                undefined,
                at + MOVE_SECONDS
            );
        }
    }

    #animateRoundEnded(
        timeline: gsap.core.Timeline,
        result: Extract<EventView, { type: "roundEnded" }>["result"]
    ) {
        const at = timeline.duration();

        for (const playerId of result.thirtyOnePlayerIds) {
            this.#popup(timeline, "31!", this.#seatCenter(playerId), at);
        }

        for (const [playerId, change] of Object.entries(result.chipChanges)) {
            this.#popup(
                timeline,
                String(change),
                this.#seatCenter(playerId),
                at + 0.3
            );
        }
    }

    #animateRoundStarted(
        timeline: gsap.core.Timeline,
        event: Extract<EventView, { type: "roundStarted" }>,
        game: GameView,
        viewerId: string
    ) {
        const { layout } = this.#cards;

        if (layout === undefined) {
            return;
        }

        const outgoing = [...this.#cards.hands.values()].flat();

        if (this.#cards.discardTop !== undefined) {
            outgoing.push(this.#cards.discardTop);
        }

        this.#cards.hands.clear();
        this.#cards.discardTop = undefined;

        if (!isEmpty(outgoing)) {
            timeline.to(outgoing, { alpha: 0, duration: 0.25 });

            timeline.call(() => {
                for (const sprite of outgoing) {
                    sprite.destroy();
                }
            });
        }

        const dealerIndex = game.players.findIndex(
            (player) => player.id === event.dealerId
        );
        const order = [
            ...game.players.slice(dealerIndex + 1),
            ...game.players.slice(0, dealerIndex + 1),
        ].map((player) => player.id);
        const start = timeline.duration();
        let dealt = 0;

        for (const playerId of order) {
            this.#cards.hands.set(playerId, []);
        }

        for (let slot = 0; slot < HAND_SIZE; slot++) {
            for (const playerId of order) {
                const seat = layout.seats.get(playerId);
                const hand = this.#cards.hands.get(playerId);

                if (
                    seat === undefined ||
                    hand === undefined ||
                    (event.handSizes[playerId] ?? 0) <= slot
                ) {
                    continue;
                }

                const sprite = this.#cards.create(undefined, playerId);

                this.#cards.moveToDeck(sprite);
                this.#cards.settle(sprite, seat);
                sprite.visible = false;
                hand.push(sprite);

                const target = this.#cards.handTarget(
                    seat,
                    sprite,
                    slot,
                    HAND_SIZE
                );
                const at = start + dealt * DEAL_STAGGER_SECONDS;

                dealt += 1;

                timeline.set(sprite, { visible: true }, at);
                timeline.to(
                    sprite,
                    {
                        duration: DEAL_SECONDS,
                        ease: "power2.out",
                        x: target.x,
                        y: target.y,
                    },
                    at
                );

                timeline.call(
                    () => this.#cards.settle(sprite, seat),
                    undefined,
                    at + DEAL_SECONDS
                );
            }
        }

        const flipStart = timeline.duration();
        const viewerHand = this.#cards.hands.get(viewerId) ?? [];

        event.hand.forEach((card, index) => {
            const sprite = viewerHand[index];

            if (sprite !== undefined) {
                timeline.add(sprite.flip(card), flipStart + index * 0.08);
            }
        });

        const discard = this.#cards.createPileCard(undefined);

        this.#cards.moveToDeck(discard);
        discard.visible = false;
        this.#cards.discardTop = discard;

        const discardAt = timeline.duration();

        timeline.set(discard, { visible: true }, discardAt);
        timeline.to(
            discard,
            {
                duration: MOVE_SECONDS,
                ease: "power2.out",
                x: layout.discard.x,
                y: layout.discard.y,
            },
            discardAt
        );
        timeline.add(
            discard.flip(event.discardTop),
            discardAt + MOVE_SECONDS * 0.4
        );
    }

    #popup(
        timeline: gsap.core.Timeline,
        text: string,
        point: Point | undefined,
        at: number
    ) {
        if (point === undefined) {
            return;
        }

        addPopup(timeline, {
            at,
            layer: this.#effectLayer,
            point,
            text,
            unit: this.#cards.layout?.unit ?? 1,
        });
    }

    #seatCenter(playerId: string): Point | undefined {
        return this.#cards.layout?.seats.get(playerId)?.center;
    }
}

const makeInert = (sprite: CardSprite) => {
    sprite.removeAllListeners("pointertap");
    sprite.eventMode = "passive";
    sprite.cursor = "default";
};

// Full size and visible, for moving across the table.
const lift = (sprite: CardSprite) => {
    sprite.visible = true;
    sprite.setLook("large");
};

const playSound = (url: string) => {
    new Audio(url).play().catch(() => undefined);
};

export { EventAnimator };
