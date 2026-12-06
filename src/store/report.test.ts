import * as Sentry from '@sentry/react-native';
import { reportError } from './report';

const captureMessage = Sentry.captureMessage as jest.Mock;

describe('reportError', () => {
  beforeEach(() => {
    captureMessage.mockReset();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('envía el mensaje a Sentry con level error y el contexto', () => {
    reportError('boom', { a: 1 });
    expect(captureMessage).toHaveBeenCalledWith('boom', { level: 'error', extra: { a: 1 } });
  });

  it('no lanza si Sentry lanza', () => {
    captureMessage.mockImplementation(() => {
      throw new Error('sentry down');
    });
    expect(() => reportError('boom')).not.toThrow();
  });
});
