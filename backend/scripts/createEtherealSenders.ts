// For creating fake SMTP accounts on ethereal
import nodemailer from 'nodemailer';

process.env.ETHEREAL_CACHE = 'no';

async function main() {
  const howMany = Number(process.argv[2]) || 3;
  const accounts: string[] = [];

  for (let i = 0; i < howMany; i++) {
    const account = await nodemailer.createTestAccount();
    accounts.push(`${account.user}:${account.pass}`);
    console.log(`Created sender ${i + 1}: ${account.user}`);
  }

  console.log('\nPaste this into backend/.env:\n');
  console.log(`ETHEREAL_SENDERS=${accounts.join(',')}`);
  console.log('\nLog in at https://ethereal.email/login with any of these to see the emails.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
