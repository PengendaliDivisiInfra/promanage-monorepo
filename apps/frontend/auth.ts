import NextAuth from 'next-auth';
import Auth0 from 'next-auth/providers/auth0';
import { createClient } from '@supabase/supabase-js';

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Auth0({
      clientId: process.env.AUTH0_CLIENT_ID,
      clientSecret: process.env.AUTH0_CLIENT_SECRET,
      issuer: process.env.AUTH0_ISSUER,
    }),
  ],
  callbacks: {
    async jwt({ token, account, user, trigger }) {
      if (account) {
        token.accessToken = account.access_token;
      }

      const emailToFetch = user?.email || token.email;

      // Paksa pengambilan data setiap kali ada trigger update atau secara periodik
      // Ini memastikan perubahan role di Supabase cepat tercermin.
      if (emailToFetch) {
        const supabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!
        );

        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('id, org_id, role, is_super_admin')
          .eq('email', emailToFetch)
          .single();

        if (profileError) {
          console.error('🔥 GAGAL FETCH PROFILE DI AUTH.TS:', profileError.message);
        }

        if (profile) {
          token.id = profile.id;
          token.org_id = profile.org_id;
          token.role = profile.role;
          token.is_super_admin = profile.is_super_admin === true; // Pastikan boolean
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token.accessToken) {
        session.accessToken = token.accessToken as string;
      }
      
      const sessionUser = session.user as any;
      sessionUser.id = token.id;
      sessionUser.org_id = token.org_id;
      sessionUser.role = token.role;
      sessionUser.is_super_admin = token.is_super_admin === true;

      return session;
    },
  },
});

