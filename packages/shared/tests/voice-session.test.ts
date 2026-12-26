import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  VOICE_AWAY_LIMIT_MS,
  startVoiceSession,
  voiceProblem,
  type VoiceEnd,
  type VoiceSdk,
  type VoiceTrack,
} from '../dist/index.js';

type Handler = (...args: unknown[]) => unknown;
const agoraError = (code: string, message = '') =>
  Object.assign(new Error(message), { name: 'AgoraRTCException', code });

/** Stands in for the Agora SDK. `emit` plays the part of its servers. */
class Mic implements VoiceTrack {
  open = true;
  muted = false;
  ended: Handler = () => undefined;
  close() {
    this.open = false;
  }
  async setMuted(muted: boolean) {
    this.muted = muted;
  }
  on(_event: string, listener: Handler) {
    this.ended = listener;
  }
}

function setUp(overrides: { hungUp?: boolean; join?: () => Promise<unknown> } = {}) {
  const mics: Mic[] = [];
  const log: string[] = [];
  const states: string[] = [];
  const ends: VoiceEnd[] = [];
  const handlers = new Map<string, Handler>();
  let micError: Error | undefined;
  let subscribeErrors = 0;
  let publishGate: Promise<unknown> | undefined;
  const client = {
    on: (event: string, listener: Handler) => void handlers.set(event, listener),
    join: overrides.join ?? (async () => log.push('join')),
    publish: async (track: Mic) => {
      await publishGate;
      log.push(`publish ${mics.indexOf(track)}`);
    },
    unpublish: async (track: Mic) => void log.push(`unpublish ${mics.indexOf(track)}`),
    subscribe: async () => {
      if (subscribeErrors-- > 0) throw agoraError('UNEXPECTED_RESPONSE');
      return { play: () => void log.push('play') };
    },
    leave: async () => void log.push('leave'),
  };
  const sdk: VoiceSdk<Mic> = {
    setLogLevel: () => undefined,
    createMicrophoneAudioTrack: async () => {
      if (micError) throw micError;
      const mic = new Mic();
      mics.push(mic);
      return mic;
    },
    createClient: () => client,
  };
  const session = startVoiceSession({
    loadSdk: async () => sdk,
    getCredentials: async () => {
      log.push('credentials');
      return { appId: 'a', channel: 'c', token: 't', uid: 1 };
    },
    theyHungUp: async () => overrides.hungUp ?? false,
    onState: (state) => states.push(state),
    onEnd: (end) => ends.push(end),
    onSoundBlocked: () => log.push('sound blocked'),
  });
  return {
    session,
    sdk,
    mics,
    log,
    states,
    ends,
    emit: (event: string, ...args: unknown[]) => handlers.get(event)?.(...args),
    failMic: (error: Error) => (micError = error),
    failSubscribe: (times: number) => (subscribeErrors = times),
    holdPublish: (gate: Promise<unknown>) => (publishGate = gate),
  };
}

/** Lets pending promises run; the clock stands still. */
const settle = async () => {
  for (let i = 0; i < 30; i++) await Promise.resolve();
};
const pass = async (ms: number) => {
  mock.timers.tick(ms);
  await settle();
};

describe('voice session', () => {
  beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'] }));
  afterEach(() => mock.timers.reset());

  it('connects, talks and hangs up, with the microphone off at the end', async () => {
    const call = setUp();
    await settle();
    assert.deepEqual(call.log, ['credentials', 'join', 'publish 0']);
    call.emit('user-joined');
    call.emit('user-published', {}, 'audio');
    await settle();
    call.session.hangUp();
    call.session.hangUp();
    await pass(VOICE_AWAY_LIMIT_MS * 2);
    assert.deepEqual(call.states, ['waiting', 'talking']);
    assert.deepEqual(call.ends, [{ reason: 'hung-up' }]);
    assert.equal(call.mics[0]!.open, false);
    assert.equal(call.log.filter((l) => l === 'leave').length, 1);
  });

  it('asks for no credentials without a working microphone', async () => {
    const call = setUp();
    call.failMic(agoraError('PERMISSION_DENIED'));
    await settle();
    assert.deepEqual(call.log, []);
    const [end] = call.ends;
    assert.ok(end?.reason === 'failed');
    assert.equal(voiceProblem(end.error), 'microphone-blocked');
  });

  it('gives up on a connection that never comes', async () => {
    const call = setUp({ join: () => new Promise(() => undefined) });
    await settle();
    await pass(30_000);
    const [end] = call.ends;
    assert.ok(end?.reason === 'failed');
    assert.equal(voiceProblem(end.error), 'connection');
    assert.equal(call.mics[0]!.open, false);
  });

  it('stops waiting when nobody answers, and a new link gives more time', async () => {
    const call = setUp();
    await settle();
    call.session.waitUntil(Date.now() + 60_000);
    await pass(50_000);
    call.session.waitUntil(Date.now() + 60_000);
    await pass(50_000);
    assert.deepEqual(call.ends, []);
    await pass(10_000);
    assert.deepEqual(call.ends, [{ reason: 'no-answer' }]);
    assert.equal(call.mics[0]!.open, false);
  });

  it('tells hanging up from reloading the page', async () => {
    const hungUp = setUp({ hungUp: true });
    await settle();
    hungUp.emit('user-joined');
    hungUp.emit('user-left', {}, 'Quit');
    await settle();
    assert.deepEqual(hungUp.ends, [{ reason: 'they-hung-up' }]);

    const reloaded = setUp({ hungUp: false });
    await settle();
    reloaded.emit('user-joined');
    reloaded.emit('user-left', {}, 'Quit');
    await settle();
    await pass(VOICE_AWAY_LIMIT_MS - 1);
    reloaded.emit('user-joined');
    await pass(VOICE_AWAY_LIMIT_MS);
    assert.deepEqual(reloaded.states, ['waiting', 'talking', 'away', 'talking']);
    assert.deepEqual(reloaded.ends, []);
    reloaded.emit('user-left', {}, 'ServerTimeOut');
    await pass(VOICE_AWAY_LIMIT_MS);
    assert.deepEqual(reloaded.ends, [{ reason: 'they-left' }]);
  });

  it('shows its own lost connection, and ends if it does not come back', async () => {
    const call = setUp();
    await settle();
    call.emit('user-joined');
    call.emit('connection-state-change', 'RECONNECTING', 'CONNECTED');
    call.emit('connection-state-change', 'CONNECTED', 'RECONNECTING');
    call.emit('connection-state-change', 'RECONNECTING', 'CONNECTED');
    await pass(VOICE_AWAY_LIMIT_MS);
    assert.deepEqual(call.states, [
      'waiting',
      'talking',
      'reconnecting',
      'talking',
      'reconnecting',
    ]);
    assert.deepEqual(call.ends, [{ reason: 'disconnected' }]);
  });

  it('names the one-hour limit', async () => {
    const call = setUp();
    await settle();
    call.emit('connection-state-change', 'DISCONNECTED', 'CONNECTED', 'TOKEN_EXPIRE');
    assert.deepEqual(call.ends, [{ reason: 'time-limit' }]);
  });

  it('goes on with another microphone, still muted, or ends if there is none', async () => {
    const call = setUp();
    await settle();
    await call.session.setMuted(true);
    call.mics[0]!.ended();
    await settle();
    assert.deepEqual(call.log.slice(-2), ['unpublish 0', 'publish 1']);
    assert.deepEqual(
      call.mics.map((m) => [m.open, m.muted]),
      [
        [false, true],
        [true, true],
      ],
    );
    call.failMic(agoraError('DEVICE_NOT_FOUND'));
    call.mics[1]!.ended();
    await settle();
    assert.deepEqual(call.ends, [{ reason: 'microphone-lost' }]);
  });

  it('tries again when the other voice does not come through', async () => {
    const call = setUp();
    await settle();
    call.emit('user-joined');
    call.failSubscribe(2);
    call.emit('user-published', {}, 'audio');
    for (let i = 0; i < 2; i++) {
      await settle();
      await pass(1000);
    }
    assert.ok(call.log.includes('play'));
    call.failSubscribe(3);
    call.emit('user-published', {}, 'audio');
    for (let i = 0; i < 3; i++) {
      await settle();
      await pass(1000);
    }
    assert.equal(call.ends[0]?.reason, 'failed');
  });

  it('sends the new microphone when the old one was lost while connecting', async () => {
    const call = setUp();
    let release = () => {};
    call.holdPublish(new Promise<void>((resolve) => (release = resolve)));
    await settle();
    call.mics[0]!.ended();
    await settle();
    assert.equal(call.mics.length, 2);
    release();
    await settle();
    assert.deepEqual(call.log.slice(2), ['publish 0', 'unpublish 0', 'publish 1']);
    assert.deepEqual(call.states, ['waiting']);
    assert.deepEqual(
      call.mics.map((m) => m.open),
      [false, true],
    );
  });

  it('keeps the call when the other person mutes before their voice came through', async () => {
    const call = setUp();
    await settle();
    call.emit('user-joined');
    call.failSubscribe(10);
    call.emit('user-published', {}, 'audio');
    await settle();
    call.emit('user-unpublished', {}, 'audio');
    for (let i = 0; i < 4; i++) await pass(1000);
    assert.deepEqual(call.ends, []);
    call.failSubscribe(0);
    call.emit('user-published', {}, 'audio');
    await settle();
    assert.ok(call.log.includes('play'));
  });

  it('tells the server first when hanging up, but never waits long for it', async () => {
    const call = setUp();
    await settle();
    call.session.hangUp(new Promise(() => undefined));
    assert.equal(call.mics[0]!.open, false, 'the microphone is off at once');
    await settle();
    assert.ok(!call.log.includes('leave'));
    await pass(3000);
    assert.ok(call.log.includes('leave'));
  });

  it('turns the microphone off when cancelled while it was being opened', async () => {
    const call = setUp();
    call.session.hangUp();
    await settle();
    assert.ok(call.mics.every((m) => !m.open));
    assert.deepEqual(call.log, []);
  });

  it('reports blocked sound during the call only', async () => {
    const call = setUp();
    await settle();
    call.sdk.onAutoplayFailed?.();
    assert.ok(call.log.includes('sound blocked'));
  });

  it('recognises wrong keys, and leaves other errors to the caller', () => {
    const keys = 'CAN_NOT_GET_GATEWAY_SERVER: invalid vendor key, can not find appid';
    assert.equal(voiceProblem(agoraError('CAN_NOT_GET_GATEWAY_SERVER', keys)), 'refused');
    assert.equal(voiceProblem(agoraError('CAN_NOT_GET_GATEWAY_SERVER', 'timeout')), 'connection');
    assert.equal(voiceProblem(new Error('This call has ended')), null);
    assert.equal(voiceProblem(undefined), null);
  });
});
