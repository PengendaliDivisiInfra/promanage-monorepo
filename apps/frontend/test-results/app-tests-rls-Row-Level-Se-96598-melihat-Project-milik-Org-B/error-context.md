# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: app/tests/rls.spec.ts >> Row Level Security (RLS) Audit >> User A TIDAK BOLEH melihat Project milik Org B
- Location: app/tests/rls.spec.ts:33:7

# Error details

```
TypeError: Cannot read properties of null (reading 'org_id')
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | import { createClient } from '@supabase/supabase-js';
  3  | 
  4  | // Gunakan env dari Supabase Dashboard Anda
  5  | const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://rqthayjldcajucennjyt.supabase.co';
  6  | const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'MASUKKAN_ANON_KEY_DISINI';
  7  | 
  8  | test.describe('Row Level Security (RLS) Audit', () => {
  9  |   let supabaseUserA: any;
  10 |   let supabaseUserB: any;
  11 |   let orgIdB: string;
  12 | 
  13 |   test.beforeAll(async () => {
  14 |     // 1. Login sebagai User A (Admin Org A)
  15 |     supabaseUserA = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  16 |     const { data: authA } = await supabaseUserA.auth.signInWithPassword({
  17 |       email: 'user_a@example.com', // GANTI dengan email test Anda
  18 |       password: 'password123',     // GANTI dengan password test Anda
  19 |     });
  20 | 
  21 |     // 2. Login sebagai User B (Admin Org B)
  22 |     supabaseUserB = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  23 |     const { data: authB } = await supabaseUserB.auth.signInWithPassword({
  24 |       email: 'user_b@example.com', // GANTI dengan email test Anda
  25 |       password: 'password123',     // GANTI dengan password test Anda
  26 |     });
  27 | 
  28 |     // 3. Dapatkan Org ID milik User B
  29 |     const { data: profileB } = await supabaseUserB.from('profiles').select('org_id').eq('id', authB.user?.id).single();
> 30 |     orgIdB = profileB.org_id;
     |                       ^ TypeError: Cannot read properties of null (reading 'org_id')
  31 |   });
  32 | 
  33 |   test('User A TIDAK BOLEH melihat Project milik Org B', async () => {
  34 |     // Coba tarik data project dengan org_id milik B menggunakan koneksi User A
  35 |     const { data, error } = await supabaseUserA
  36 |       .from('projects')
  37 |       .select('*')
  38 |       .eq('org_id', orgIdB);
  39 | 
  40 |     // Ekspektasi: data harus kosong (array length 0) karena diblokir RLS
  41 |     expect(data?.length).toBe(0);
  42 |   });
  43 | 
  44 |   test('User A TIDAK BOLEH mengedit Task milik Org B', async () => {
  45 |     // (Opsional) Coba update data task milik B menggunakan User A
  46 |     // Jika RLS bekerja, update akan sukses tapi 'affected rows' = 0, atau error.
  47 |   });
  48 | });
```