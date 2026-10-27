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
    async jwt({ token, account, user }) {
      if (account) {
        token.accessToken = account.access_token;
      }

      // Ambil data profil dari Supabase jika token belum punya org_id
      if (user?.email && !token.org_id) {
        const supabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
        );

        const { data: profile } = await supabase
          .from('profiles')
          .select('id, org_id, role, is_super_admin')
          .eq('email', user.email)
          .single();

        if (profile) {
          token.id = profile.id;
          token.org_id = profile.org_id;
          token.role = profile.role;
          token.is_super_admin = profile.is_super_admin;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token.accessToken) {
        session.accessToken = token.accessToken as string;
      }
      
      // FIX: Casting session.user as any untuk menembus strict type
      const sessionUser = session.user as any;
      sessionUser.id = token.id as string;
      sessionUser.org_id = token.org_id as string;
      sessionUser.role = token.role as string;
      sessionUser.is_super_admin = token.is_super_admin as boolean;

      return session;
    },
  },
});
