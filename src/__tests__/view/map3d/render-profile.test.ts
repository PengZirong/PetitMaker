import { expect, it } from 'vitest';
import { defaultProfile, readProfile } from '../../../state/display/render-profile';

it('round trips the effect preset and accepts only valid switches', () => {
  const profile = { ...defaultProfile, ultra: true, wind: false, environment: 'night' };
  expect(readProfile(JSON.stringify(profile))).toEqual(profile);
  expect(readProfile('bad')).toEqual(defaultProfile);
  expect(readProfile('{"environment":"unknown","waves":7,"exposure":99,"haze":0}'))
    .toEqual({ ...defaultProfile, exposure: 1.5, haze: .5 });
});
