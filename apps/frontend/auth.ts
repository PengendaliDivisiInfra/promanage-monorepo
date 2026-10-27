import NextAuth from 'next-auth';
import MicrosoftEntraID from 'next-auth/providers/microsoft-entra-id';

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    MicrosoftEntraID({
      clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID!,
      clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET!,
      // Gunakan issuer, bukan tenantId
      issuer: "https://login.microsoftonline.com/" + process.env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID + "/v2.0",
    }),
  ],
  callbacks: {
    async jwt({ token, account }) {
      // Simpan access_token ke dalam token JWT saat login
      if (account) {
        token.accessToken = account.access_token;
      }
      return token;
    },
    async session({ session, token }) {
      // Teruskan accessToken dari JWT ke session
      if (token.accessToken) {
        session.accessToken = token.accessToken as string;
      }
      return session;
    },
  },
});