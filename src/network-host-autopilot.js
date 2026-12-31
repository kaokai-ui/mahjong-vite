import { DEFAULT_SOLO_DIFFICULTY, decideBotAction } from "./bot-ai.js";
import { getActivePlayers } from "./network-room-helpers.js";

export const HOST_AUTOPILOT_ACTION_DELAY_MS = 1000;
export const HOST_AUTOPILOT_RESULT_DELAY_MS = 2000;

export function createHostAutopilotState() {
  return { enabled: false, timer: null, pendingKey: "" };
}

export function clearHostAutopilotTimer(state) {
  if (state.timer !== null) {
    clearTimeout(state.timer);
  }
  state.timer = null;
  state.pendingKey = "";
}

// The command the AI would issue for the host seat right now, or null when the
// table is waiting for somebody else.
export function createHostAutopilotEntry(room) {
  const game = room?.game;
  const hostPlayer = getActivePlayers(room).find((player) => player.id === room.hostPlayerId);
  if (!game || !hostPlayer) {
    return null;
  }

  const action = isRoundFinished(game)
    ? { type: "restartGame" }
    : game.status === "playing"
      ? decideBotAction(game, hostPlayer.seat, DEFAULT_SOLO_DIFFICULTY)
      : null;
  if (!action) {
    return null;
  }

  return {
    key: null,
    command: {
      type: action.type,
      fromPlayerId: hostPlayer.id,
      createdAt: Date.now(),
      payload: action.payload || {},
    },
  };
}

// Room snapshots also arrive for unrelated writes (updatedAt, lastError), so the
// timer is only restarted when the game itself has moved on. The decision is
// made when the timer fires, never from the state it was scheduled with.
export function syncHostAutopilot(controller, runEntry) {
  const state = controller.hostAutopilot;
  const game = controller.room?.game;
  if (!state.enabled || !controller.isHost() || !isHostTurn(controller.room)) {
    clearHostAutopilotTimer(state);
    return;
  }

  const key = getGameProgressKey(game);
  if (state.timer !== null && state.pendingKey === key) {
    return;
  }

  clearHostAutopilotTimer(state);
  state.pendingKey = key;
  state.timer = setTimeout(
    () => {
      clearHostAutopilotTimer(state);
      // A command in flight re-syncs the autopilot once it completes.
      if (!state.enabled || !controller.isHost() || controller.processingCommand) {
        return;
      }
      const entry = createHostAutopilotEntry(controller.room);
      if (entry) {
        runEntry(entry);
      }
    },
    isRoundFinished(game) ? HOST_AUTOPILOT_RESULT_DELAY_MS : HOST_AUTOPILOT_ACTION_DELAY_MS,
  );
}

function isRoundFinished(game) {
  return game?.status === "finished";
}

function isHostTurn(room) {
  const game = room?.game;
  if (!game) {
    return false;
  }
  if (isRoundFinished(game)) {
    return true;
  }
  if (game.status !== "playing") {
    return false;
  }

  const hostSeat = getActivePlayers(room).find((player) => player.id === room.hostPlayerId)?.seat;
  const actingSeat = ["response", "robKong"].includes(game.phase) ? game.pendingClaim?.toSeat : game.turnSeat;
  return typeof hostSeat === "number" && actingSeat === hostSeat;
}

function getGameProgressKey(game) {
  return [
    game.roundNumber,
    game.status,
    game.phase,
    game.turnSeat,
    game.wall?.length,
    game.latestDiscard?.id,
    game.pendingClaim?.candidateIndex,
  ].join(":");
}
