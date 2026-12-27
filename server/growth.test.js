import assert from 'node:assert/strict';
import test from 'node:test';
import { manageRunpodBudget } from './growth.js';

test('the administrator can save an unlimited GPU budget or a zero-dollar pause', async () => {
  let storedLimit = 3000;
  const owner = '761fd5f0-b999-4542-9e42-2ca1ffd3de52';
  const database = action => action(async (strings, ...parameters) => {
    const statement = strings.join('?');
    if (statement.includes('update morphly_workspace.runpod_budget')) {
      assert.equal(parameters[1], owner);
      storedLimit = parameters[0];
      return [];
    }
    return [{ limitCents: storedLimit, perJobMicros: 375000, reservedMicros: '9750000' }];
  });
  const save = body => manageRunpodBudget(new Request('https://ai.morphly.fun/api/admin/gpu-budget', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }), owner, database);
  const read = () => manageRunpodBudget(new Request('https://ai.morphly.fun/api/admin/gpu-budget'), owner, database);
  assert.equal((await (await save({ limitCents: null })).json()).limitCents, null);
  assert.deepEqual(await (await read()).json(), { limitCents: null, perJobMicros: 375000, reservedMicros: 9750000 });
  assert.equal((await (await save({ limitCents: 0 })).json()).limitCents, 0);
  await assert.rejects(save({}), { status: 400 });
  await assert.rejects(save({ limitCents: 'unlimited' }), { status: 400 });
  assert.equal((await (await read()).json()).limitCents, 0);
});
