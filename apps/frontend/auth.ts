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

      const emailToFetch = user?.email || token.email;

      if (emailToFetch && !token.org_id) {
        // Gunakan Service Role Key agar menembus RLS saat proses login
        const supabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY! // Wajib ada di .env Vercel
        );

        const { data: profile, error } = await supabase
          .from('profiles')
          .select('id, org_id, role, is_super_admin')
          .eq('email', emailToFetch)
          .single();

        if (profile) {
          token.id = profile.id;
          token.org_id = profile.org_id;
          token.role = profile.role;
          token.is_super_admin = profile.is_super_admin;
        }
        
        if (error) {
          console.error("Gagal fetch profile di auth.ts:", error.message);
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token.accessToken) {
        session.accessToken = token.accessToken as string;
      }
      
      const sessionUser = session.user as any;
      sessionUser.id = token.id as string;
      sessionUser.org_id = token.org_id as string;
      sessionUser.role = token.role as string;
      sessionUser.is_super_admin = token.is_super_admin as boolean;

      return session;
    },
  },
});
