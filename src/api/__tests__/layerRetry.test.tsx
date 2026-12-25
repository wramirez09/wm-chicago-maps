import {QueryClientProvider} from '@tanstack/react-query';
import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';

import {useLayer} from '../hooks';
import {createQueryClient, LAYER_RETRY} from '../queryClient';

const lines = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: '22#0',
      geometry: {type: 'LineString', coordinates: [[-87.65, 41.94], [-87.64, 41.93]]},
      properties: {route: '22', name: 'Clark', color: '#565a5c'},
    },
  ],
};

const respond = (status: number, body: unknown) => ({
  ok: status < 400,
  status,
  headers: {get: () => null},
  json: async () => body,
  text: async () => JSON.stringify(body),
});

let count: number | undefined;
function Probe() {
  count = useLayer('bus-routes').data?.features.length;
  return null;
}

it('asks again for a layer that was not ready, and stops once it has it', async () => {
  jest.useFakeTimers();
  const fetchMock = jest
    .fn()
    .mockResolvedValueOnce(
      respond(503, {statusCode: 503, error: 'Service Unavailable', message: 'not ready'}),
    )
    .mockResolvedValue(respond(200, lines));
  const realFetch = globalThis.fetch;
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  const client = createQueryClient();
  let tree!: ReactTestRenderer;

  await act(async () => {
    tree = create(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );
    await jest.advanceTimersByTimeAsync(100);
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(count).toBeUndefined();

  await act(() => jest.advanceTimersByTimeAsync(LAYER_RETRY + 100));
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(count).toBe(1);

  await act(() => jest.advanceTimersByTimeAsync(3 * LAYER_RETRY));
  expect(fetchMock).toHaveBeenCalledTimes(2);

  await act(async () => tree.unmount());
  client.clear();
  globalThis.fetch = realFetch;
  jest.useRealTimers();
});
