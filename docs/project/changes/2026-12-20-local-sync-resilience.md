# 2026-12-20-local-sync-resilience

## Scope
Phase 4 on feature/local-sync-resilience from feature/local-sync-status at 4cc787da908c56c627a09e33c2f82f2bcc25e514. Includes phases 1–3. No deployment.

## Cases
A missed reconnect event could leave peers idle. Only one side tried to dial. A blocked writer could delay disconnect. Unreadable identity files could trigger a new identity. A failed migration must preserve existing pairings.

## Decision
Refresh discovery on resume. Check the outbound IPv4 address every five seconds and reset sessions on changes or a clock gap over 35 seconds. Reject stale handshakes and retry from the other peer after ten seconds. Bound writes and interrupt closed sockets. Serialize webview refreshes with a trailing exchange on wake or reconnect. Desktop timers may be throttled. Mobile catches up after suspension.

Keep the wire format. Protect the private key via Apple Keychain, Windows DPAPI or an Android Keystore wrapping key. Verify readback before atomic replacement. Never replace unreadable identities. Peer metadata remains readable. Linux retains owner-only file storage. Migration occurs on first identity access including status checks. Rollback must retain vault support because older builds cannot read the new reference.

## Verification
TypeScript, 20 simulated local tests and 13 related suites passed. Seven Rust transport and storage tests passed with a temporary Tauri shell stub, loopback sockets and simulated vault. Isolated Rust adapter checks passed for macOS, iOS, Android and Windows. Kotlin compiled against Android API 24. Cargo locked metadata passed.

## Follow-up
Full native builds and real OS vault access remain unverified. Test upgrades with existing pairings, locked startup, app restart, tray operation, sleep during file transfer, mixed versions and Wi-Fi roaming on physical devices. Switching networks with the same local address may rely on discovery and socket timeouts. No continuous mobile execution guarantee.

## Dashboard
Verified the matching ID under RemoNook Development → Change log.
