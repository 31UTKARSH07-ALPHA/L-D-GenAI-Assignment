import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSupportRequest } from '../src/validation.js';

const valid = { customerName: 'Rahul', complaint: 'I received a damaged product yesterday.', tone: 'professional' };

test('accepts a valid request and normalises tone', () => {
  const { data, errors } = validateSupportRequest({ ...valid, tone: '  Friendly ' });
  assert.equal(errors, undefined);
  assert.equal(data.tone, 'friendly');
});

test('accepts all three supported tones', () => {
  for (const tone of ['professional', 'friendly', 'apologetic']) {
    assert.ok(validateSupportRequest({ ...valid, tone }).data);
  }
});

test('rejects empty / whitespace complaint', () => {
  assert.ok(validateSupportRequest({ ...valid, complaint: '' }).errors);
  assert.ok(validateSupportRequest({ ...valid, complaint: '   ' }).errors);
});

test('rejects missing fields, non-strings and unsupported tone', () => {
  assert.ok(validateSupportRequest({}).errors.length >= 3);
  assert.ok(validateSupportRequest({ ...valid, customerName: 42 }).errors);
  assert.ok(validateSupportRequest({ ...valid, tone: 'angry' }).errors[0].includes('tone'));
  assert.ok(validateSupportRequest(undefined).errors);
});
