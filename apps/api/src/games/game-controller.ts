import type {
    ClientMessage,
    CreateGameRequest,
    GameSummaryResponse,
    JoinGameRequest,
    SeatResponse,
} from "@31/protocol";
import type { Response } from "express";
import {
    clientMessageSchema,
    createGameRequestSchema,
    joinGameRequestSchema,
} from "@31/protocol";
import {
    Body,
    Controller,
    Get,
    Headers,
    HttpCode,
    Inject,
    Ip,
    Param,
    Post,
    Res,
    UseGuards,
} from "@nestjs/common";
import { ApiException } from "../controllers/api-exception";
import { BodyPipe } from "../controllers/body-pipe";
import { ControllerResult } from "../controllers/controller-result";
import { ConnectionManager } from "../realtime/connection-manager";
import { GameCodeGuard } from "./game-code-guard";
import { RoomService } from "./room-service";

@Controller("games")
@UseGuards(GameCodeGuard)
class GameController {
    readonly #connections: ConnectionManager;

    readonly #rooms: RoomService;

    constructor(
        @Inject(RoomService) rooms: RoomService,
        @Inject(ConnectionManager) connections: ConnectionManager
    ) {
        this.#rooms = rooms;
        this.#connections = connections;
    }

    @Post(":code/commands")
    @HttpCode(204)
    command(
        @Param("code") code: string,
        @Headers("authorization") authorization: string | undefined,
        @Body(new BodyPipe(clientMessageSchema)) message: ClientMessage
    ): void {
        ControllerResult.unwrapCommand(
            this.#connections.command(code, bearerToken(authorization), message)
        );
    }

    @Post()
    async create(
        @Body(new BodyPipe(createGameRequestSchema)) body: CreateGameRequest,
        @Ip() ip: string | undefined
    ): Promise<SeatResponse> {
        return ControllerResult.unwrap(
            await this.#rooms.create(body, ip ?? "unknown")
        );
    }

    @Get(":code/events")
    events(
        @Param("code") code: string,
        @Headers("authorization") authorization: string | undefined,
        @Res() response: Response
    ): void {
        ControllerResult.unwrapCommand(
            this.#connections.openStream(
                code,
                bearerToken(authorization),
                response
            )
        );
    }

    @Post(":code/join")
    @HttpCode(200)
    async join(
        @Param("code") code: string,
        @Body(new BodyPipe(joinGameRequestSchema)) body: JoinGameRequest,
        @Ip() ip: string | undefined
    ): Promise<SeatResponse> {
        return ControllerResult.unwrap(
            await this.#rooms.join(code, body, ip ?? "unknown")
        );
    }

    @Get(":code")
    summary(@Param("code") code: string): GameSummaryResponse {
        const result = this.#rooms.summary(code);

        if (result === undefined) {
            throw ApiException.fromApiError("gameNotFound");
        }

        return result;
    }
}

const bearerToken = (authorization = ""): string =>
    /^Bearer (.+)$/.exec(authorization)?.[1] ?? "";

export { GameController };
