# wuolalt runs on a home server behind Cloudflare Tunnel

The first version runs on k3s on a home laptop, because self-hosting and Kubernetes are a goal of the project in themselves, and the launch waits for them. The laptop's IPv4 address is shared, so visitors reach it through Cloudflare Tunnel. Cloudflare decrypts every request, so it is a processor of personal data, named in the privacy notice. Its cache is bypassed for the whole site, because a cached PDF would outlive its withdrawal.

## Considered Options

- **A rented EU server**: rejected so that the project can be self-hosted. It would also have avoided the home contract's limits and the laptop's worn battery and single disk.
- **A small relay server over WireGuard**: rejected for the extra machine and cost, although it would have kept TLS on the laptop and the traffic away from third parties.
- **An unshared IPv4 address with ports forwarded**: rejected because it exposes the home address and connection.

## Consequences

- Personal data no longer stays within EU companies. Cloudflare is covered by the EU standard contractual clauses.
- The domain's DNS is on Cloudflare.
- The home contract forbids use beyond a consumer's personal use. A suspension, a power cut or a failure of the laptop's only disk takes the site down until it is fixed. PDFs survive in the bucket, and the database survives in hourly dumps (ADR-0009).
- Uploads are limited by Cloudflare's free plan to 100 MB a request.
