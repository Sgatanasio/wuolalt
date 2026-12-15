# The email service's own copies follow its settings

wuolalt promises that a message to a Contributor is kept nowhere once it is delivered, and is erased if it can't be delivered within 24 hours. That promise covers what wuolalt itself keeps. The copies an email service keeps follow that service's own settings, and we choose the service that keeps the least. Every affordable provider keeps some record of what it sends, and only a mail server of our own would keep none.

We use Brevo, told never to store message bodies, with the shortest log retention it offers. When an account closes, we ask it to erase that address's logs. If its free plan doesn't offer these settings, we use Sweego, which keeps logs for 7 days.

## Considered Options

- **A mail server of our own**: rejected because mail from a home or rented server address usually lands in spam, and sign-in depends on it arriving.
- **A provider that keeps nothing**: none within the budget does. Lettermint's no-retention plan costs more than the whole budget, and Resend and Amazon SES keep about 30 days.

## Consequences

- Brevo may take up to 72 hours to finish erasing an address's logs.
- The privacy notice names the email service and what it keeps.
