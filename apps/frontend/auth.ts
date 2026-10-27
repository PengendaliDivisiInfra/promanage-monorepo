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

      // Cari berdasarkan email dari user (Auth0) atau dari token
      const emailToFetch = user?.email || token.email;

      if (emailToFetch) {
        const supabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!
        );

        // Gunakan maybeSingle() agar tidak error jika data kosong/ganda
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('id, org_id, role, is_super_admin')
          .eq('email', emailToFetch)
          .maybeSingle();

        if (error) {
          console.error('🔥 ERROR SUPABASE:', error.message);
        }

        if (profile) {
          token.id = profile.id;
          token.org_id = profile.org_id;
          token.role = profile.role;
          // Paksa konversi ke boolean murni
          token.is_super_admin = Boolean(profile.is_super_admin); 
        } else {
          console.log('⚠️ Profil tidak ditemukan di DB untuk email:', emailToFetch);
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
      sessionUser.is_super_admin = token.is_super_admin;

      return session;
    },
  },
});
