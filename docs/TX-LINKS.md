# 트랜잭션 링크 표

이 문서는 `scripts/tx-links.ts`가 `scripts/e2e.ts`의 실행 기록으로 만든 생성물이다. 직접 고치지 않는다.

| 항목 | 값 |
|---|---|
| 클러스터 | 로컬 검증자(localnet). 탐색기 링크는 같은 PC에서 검증자가 떠 있을 때만 열린다 |
| 프로그램 | `AZqaZWK4qHdZume7GsxDLTVqXMCr2VbCqyPJoa2Tjfen` |
| 풀 | [3070847620046202467](https://explorer.solana.com/address/6E2NhgQiThBn5P9Aow8DUq63cGjpFXqQ7JfQV1owM2Zq?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 실행 시각(UTC) | 2026-12-08T00:01:12.933Z |
| 트랜잭션 | 50건(성공 40건, 거절 10건) |
| 세션 생성 시간 | 1.1초(트랜잭션 9건) |
| 세션 하나의 비용 | 0.040795 SOL(수수료와 계정 임대료, 릴레이어 부담) |
| 항차 1건 흐름의 비용 | 0.046209 SOL(세션 생성과 거절 시연 포함) |
| 세션 완주 비용 | 0.081216 SOL(항차 전부 제출·검증·정산, 청구 2회, 미승인 지갑 승인까지) |

<p>표 1. 실행 개요</p>

## 1. 단계별 트랜잭션

거절된 트랜잭션도 사전 시뮬레이션 없이 보내 서명이 체인에 남는다. 수수료 단위는 lamports, 연산량 단위는 CU다.

| # | 단계 | 명령 | 결과 | 오류 사유 | 수수료 | 연산량 | 탐색기 |
|---|---|---|---|---|---|---|---|
| 1 | 세션 생성 | `create_pool` | 성공 |  | 10,000 | 90,232 | [3cZoEAQk…u5JM](https://explorer.solana.com/tx/3cZoEAQkspCWZ1UfEAucXPn6TsvT5ihfjwWmrTqhCTPLTx8M37EZLRzwifjHLfxT8BvXQbiVvdLGPRHncy2eu5JM?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 2 | 세션 생성 | `mint_to` | 성공 |  | 10,000 | 40,989 | [2oYsnMmU…XXye](https://explorer.solana.com/tx/2oYsnMmUgX9SpiDcd1MGzkBCg96wsbu8XQ8Ntmu8vFonG1R2iYyPrDjhVH11xb73gEj3MQ8uCLCMAM7cXm4QXXye?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 3 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 47,448 | [3pFJojdu…spDd](https://explorer.solana.com/tx/3pFJojdu6NLtDZFdUEaW45aA4h3WMYjqjhGMmX3mPkgCrdkfu9cjxHLxX9U9kbTn2LaJb9WKCsTgC5ApXQmRspDd?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 4 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 48,948 | [5q6cWjk7…79v3](https://explorer.solana.com/tx/5q6cWjk7Vae58PvdHPNJwQM1cTc5uo8CfTpGJoTQmt1NWYEUix8HsXYiSeCYJCg7eAtj543PQT9bgMXPGR8279v3?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 5 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 47,448 | [4vQxLjZH…nej7](https://explorer.solana.com/tx/4vQxLjZHv77pSnGhf5nWBnpt86zZbanTJDUJT1JTdFqgDNbHWTwA7DJw8YWiZbwotWuV7QQXTo8JrEd25Yvfnej7?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 6 | 세션 생성 | `approve_investor` | 성공 |  | 10,000 | 54,844 | [u97PFP7t…yqjm](https://explorer.solana.com/tx/u97PFP7t5WgQ1nRkCGqkz3bfb69F6qUHRWbFpa3uhBLoautveHBWJsWDiwTFvcYFs1VQN6p5h5jzBZUiE4tyqjm?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 7 | 세션 생성 | `approve_investor` | 성공 |  | 10,000 | 53,347 | [vPRNbsn2…hCoh](https://explorer.solana.com/tx/vPRNbsn2r612rTX13oeiXhDnzRxWg6duHeH1b9V7MTHo1v9V3sGNx4ps3k1z3iguQQEY6vT3WuotHNWEwMbhCoh?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 8 | 세션 생성 | `subscribe` | 성공 |  | 15,000 | 93,201 | [3yXwHzsd…JW4w](https://explorer.solana.com/tx/3yXwHzsdC17q7n5MjhERc9pxSgkfECDWsAEk4fRUFJta86phDeR22h4kKxx13sFEhYFnKtZAsFwnhqUzg51oJW4w?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 9 | 세션 생성 | `subscribe` | 성공 |  | 15,000 | 93,187 | [KEgTn4WG…qjG3](https://explorer.solana.com/tx/KEgTn4WG66jDk82oba1T4SUQAumQnfW9pJDnrkDRAh7QxDatnjgZEr4QPLgnezav3e1H6BgEGNwsKUMvHjgqjG3?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 10 | 청약 | `subscribe` | 성공 |  | 15,000 | 47,496 | [3nFnuqz3…NmY3](https://explorer.solana.com/tx/3nFnuqz3GCmjj6zrMmrJNpqSzQRNK6hd6m9jYMzRJPjvJyQwmVW7K8sZVVPbHbEVgFka2Xt1TCZidNx9YjAFNmY3?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 11 | 한도 초과 청약 | `subscribe` | 거절 | 1인 한도 30,000,000원 초과 (InvestorCapExceeded, 6003) | 15,000 | 31,962 | [5LXQbxrg…Yomg](https://explorer.solana.com/tx/5LXQbxrgpjAn5NmyyWGtgi3MN1VBVn14bkM8961AYRCoDt4XtuUbyziJ51ux67sPPuyyGbnJvTzUZEGEer6DYomg?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 12 | 풀 활성화 | `activate_pool` | 성공 |  | 10,000 | 20,419 | [21xTeMdm…8S7r](https://explorer.solana.com/tx/21xTeMdmt6cGJSyb2HWY6Fgf4xpYFtD7dfQ4s3ZKFx6LTRFFydGC98kLvwEwzztihUiws4txKy2bZR8X7B5o8S7r?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 13 | 순서가 어긋난 운항보고 제출 | `submit_voyage` | 거절 | 항차 번호가 다음 순번이 아님(앞 항차를 먼저 제출해야 함) (InvalidVoyageNumber, 6020) | 10,000 | 41,626 | [ARKByrZM…DWwH](https://explorer.solana.com/tx/ARKByrZMrePpn53DsQADsvw1BzJ3hN8rNSkq6myMNtxfoq2FcpGeKUnw2JD7jY85Pg7AfjWPspxKb8KtzfdDWwH?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 14 | 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 59,334 | [4tGmA5BS…vW77](https://explorer.solana.com/tx/4tGmA5BSgsqSifZDX7ST75SF9jGmcJ3SfgWeCiQyWGCaN8USxugemXVshXD7HDKQmUKhBeWPz6YMAt8LSs5WvW77?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 15 | 미검증 항차 정산 | `settle_voyage` | 거절 | 검증되지 않은 항차 (VoyageNotVerified, 6008) | 10,000 | 64,119 | [3HBB8XFm…Xbqn](https://explorer.solana.com/tx/3HBB8XFmLZYj5uFs4dH9Uv3DD9pwAJYpVcvq6Z6aQABgUpPFu9E27z2H29hhttQZYttXSL9nj4TnyGf8TGX1Xbqn?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 16 | 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 48,534 | [5o8YsBAu…cWWg](https://explorer.solana.com/tx/5o8YsBAuKEFfdawtMPvYEDL84L3izeEuaYWrQ2n5ptcp8VFJwQCuvnTc4dAyAhSbWwNbhp9FbCojPQsAsQkbcWWg?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 17 | 정산 | `settle_voyage` | 성공 |  | 10,000 | 88,848 | [47TTuzHg…eH2C](https://explorer.solana.com/tx/47TTuzHgCEPgqvMPLNMjRYrbD3f6FC1W86wrpfeNxgWmBZ9RvKPvKh8u5N9MJSrEAerABGT4r3NAV2NU6xKdeH2C?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 18 | 분배금 청구 | `claim` | 성공 |  | 10,000 | 29,297 | [3o4MteMi…vo3H](https://explorer.solana.com/tx/3o4MteMiDjVCRbbuc9pbGVGWj2qG8LGTdMGsqcvpN3y3vyge99ihHBbsVytx9sNuEA7zawtt8gm7fnQLgbYwvo3H?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 19 | 청구액 없는 청구 | `claim` | 거절 | 청구할 분배금이 없음 (NothingToClaim, 6010) | 10,000 | 26,982 | [2WPTpFAN…UVpP](https://explorer.solana.com/tx/2WPTpFANAenS8ropSfiYb3ocf241TAQ3FiB15a8Z4uvwNUyqsx9MXN1yXRywPXST6H8q2R8F3xBU798sSG9XUVpP?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 20 | 적격자 간 이전 | `transfer_units` | 성공 |  | 15,000 | 50,801 | [mF8nhbA9…Wi9Z](https://explorer.solana.com/tx/mF8nhbA9e727TLJbuGEMNSLQRmdxaiC6mNib9Lg2BKu4N4TUJisTW9MkNcUxaPDzaHQb6hfJDkSN3scyhdeWi9Z?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 21 | 받는 쪽 한도 초과 이전 | `transfer_units` | 거절 | 받는 지갑의 1인 한도 30,000,000원 초과 (InvestorCapExceeded, 6003) | 15,000 | 30,052 | [2KV5iJfs…Tffu](https://explorer.solana.com/tx/2KV5iJfssKy1HEveCVMCtFwmReKZpGx6uX1Y7FDrdLATS6qxhPqBaTapBiTSNd6dGzNFaMPaz8Jz46Z43eapTffu?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 22 | 미적격 지갑 이전 | `transfer_units` | 거절 | 받는 지갑이 적격 투자자가 아님 (NotEligible, 6002) | 15,000 | 31,474 | [2WDWFahq…KfkV](https://explorer.solana.com/tx/2WDWFahqxaJjZmYQ2tEWZdfe7Vc8fVGCuPJHijSgF6AXgWUuDArXQL1Zcxi5RWNvr6PmQ17YHA9MGAmCeresKfkV?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 23 | 승인된 적 없는 지갑 이전 | `transfer_units` | 거절 | 적격 승인을 받지 않은 지갑 (AccountNotInitialized, 3012) | 15,000 | 12,626 | [2bW9XdGe…tPXZ](https://explorer.solana.com/tx/2bW9XdGeh1BEypQ1TzJEPbSNJjeewy2PPgQkUxjEHC99EWVMunqkeo9rWQJ8dVWZuQYzudWFSgzsW2crmBFWtPXZ?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 24 | 자기 자신에게 이전 | `transfer_units` | 거절 | 보내는 지갑과 받는 지갑이 같음 (SelfTransfer, 6030) | 15,000 | 31,599 | [4RpwqT5B…gsV5](https://explorer.solana.com/tx/4RpwqT5B3FvKPsy9Lv6c4Y84e7TVThMu36tnH5PgKYr6BPZzXu9L1bJcir4r1byrJXedK5TBcZCAFkwMEZbWgsV5?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 25 | 적격 해제 | `approve_investor` | 성공 |  | 10,000 | 29,713 | [3VxfToTC…iXo4](https://explorer.solana.com/tx/3VxfToTCvP5pB1Nc9up9HuaAReCRRsnPA38GvtbXve2XTVzXbtf8gEoYxZtVsZcLy9quT9rUW7Eg2u5hc7DhiXo4?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 26 | 적격 해제된 지갑 이전 | `transfer_units` | 거절 | 받는 지갑이 적격 투자자가 아님 (NotEligible, 6002) | 15,000 | 29,974 | [4p531tKR…8TLo](https://explorer.solana.com/tx/4p531tKRarV4vqi6P6wbGpFWsRFHkqaLsfUt5Xa6799LTpAJRYrCK7jdP4nptaaHhRmLMT7SqWhkrfnkM7bJ8TLo?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 27 | 적격 승인 | `approve_investor` | 성공 |  | 10,000 | 29,712 | [3Kw4aBEh…chBM](https://explorer.solana.com/tx/3Kw4aBEhAGBB5uNcKAsLf1JUEkrU4dNZ3bDRhEEJd6ScoYPBZtEzWRHiRCyGDrwTAsrnPgyxZUi9QX43FiJCchBM?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 28 | 지갑 직접 전송 | `transfer_checked` | 거절 | 동결된 계정에서는 직접 이전할 수 없음 (AccountFrozen, 17) | 10,000 | 6,084 | [3pp5CTjH…s5ah](https://explorer.solana.com/tx/3pp5CTjH4vHq6R63zcELvgi2v4v26KQhLk2cf1byx5hg71CV5dKamBK1ipF25JXS5ZU5JMtXgwG78DmYiMs5s5ah?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 29 | 총량 대사(일치) | `reconcile_supply` | 성공 |  | 10,000 | 14,563 | [LQY4NveM…Yxco](https://explorer.solana.com/tx/LQY4NveM68DS73fqoZmMCEwoLTjBhLJNX2v1pfWNLu8TifAG3auNS9XCviu3M14GqeGCCrEYZdBGHpEymXSYxco?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 30 | 총량 대사(불일치) | `reconcile_supply` | 성공 |  | 10,000 | 14,562 | [4ToWEkw2…QHfL](https://explorer.solana.com/tx/4ToWEkw2vAuEaYFVVzGUahH66ZzXp5cbr1BfXpoBnZAZsz4ThpBTsiV9BwtevYsb6gR3YkqtBpMxRUandunfQHfL?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 31 | 9900014-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 51,628 | [4LDwm4ba…55re](https://explorer.solana.com/tx/4LDwm4banLwdXGBvKS33UFge1WBHL9AofC22jEBtYQo33e28gzqSw3BXmSbNbKXxogGA2XhQw8dZwQwbUdTo55re?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 32 | 9900014-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 43,018 | [3n1WBFsV…8jKh](https://explorer.solana.com/tx/3n1WBFsVCZTpB4hZueGQ7NVcbmMkzQmWEY5RMedS4KuS1zbw9mYUfpocTB9Gtwzdv5W7KS77zg7KVbVSgAvG8jKh?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 33 | 9900014-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 85,165 | [3AHLX4Gc…SnfL](https://explorer.solana.com/tx/3AHLX4GcbdrvefYLf9QhmQPQfnVf9JpNasQFREL8iyVCV6uvW9LLmD8D1iThwmt729rLrZdy1ZaLub8HLyEhSnfL?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 34 | 9900026-1 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 45,943 | [3GrSneW3…HWPA](https://explorer.solana.com/tx/3GrSneW3YaKiZhomG6xEGW1DyPXTvTwqB3yhbJNjxSHAorqHkPgruketocUT8J4qTgw583gNP9hYU8vWaSaJHWPA?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 35 | 9900026-1 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 39,415 | [2hvk3VVh…84B4](https://explorer.solana.com/tx/2hvk3VVhXoNzZG1siWQDcKU2XCQxJRdNGEbMJLvoHWy4k8D2q1t8HBNYQ9yGVRY9JXHP3LVAzuxQAkcfuaNo84B4?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 36 | 9900026-1 정산 | `settle_voyage` | 성공 |  | 10,000 | 82,606 | [4JtdEicD…h7Xu](https://explorer.solana.com/tx/4JtdEicDDT4pSNGdtCoAW6SNnWq6JPkE5QVabTnFHpB7N4ZUMEWgZGauW93zSrpyVWxNGoZo8WCdmpqKFvb8h7Xu?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 37 | 9900026-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 50,904 | [2kVxxyfM…Gbur](https://explorer.solana.com/tx/2kVxxyfMNjv4aNo6CxyqVD6z5KzLVUpJ9Urem4turc4Y3BxVxQEvEiLGGe4zWx5ETA9DwUNVsYZtqEdFXFQ2Gbur?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 38 | 9900026-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 42,299 | [5uUvbsyo…3Ki2](https://explorer.solana.com/tx/5uUvbsyoEjUF63RKBzYfMxvMRHyWbPW1D56Fe8FociWQSfUbYE6TPC19M9nMWU7w7mycQQNa6ofKUqiWXeEh3Ki2?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 39 | 9900026-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 84,709 | [4XLmFVkk…qyxU](https://explorer.solana.com/tx/4XLmFVkkxG25C37mFa9zH1xFu4L1Mopb3345QmnysQRMbYYvuEdhJ9QwZTPY4dKovmU1JwSfpxajnmhoeVFWqyxU?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 40 | 9900026-3 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 53,130 | [2qq8krrx…Yob6](https://explorer.solana.com/tx/2qq8krrxg1RGXhSD5GrBaaG473q3QqGX579SFoMPgmHi1Jsc3xC8g7QLTH6kq41s3tfJq3UQM4ivpFkBJXQjYob6?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 41 | 9900026-3 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 43,161 | [3oU3khWq…YCAa](https://explorer.solana.com/tx/3oU3khWqV3LyPX6gjzdSZXJUatJ6VUShxxFombZNiVgm2i53r5Yv41J34we22G32ehCCa6PA7wQR87wGeHafYCAa?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 42 | 9900026-3 정산 | `settle_voyage` | 성공 |  | 10,000 | 73,636 | [2WdVpUUH…R6Kb](https://explorer.solana.com/tx/2WdVpUUH33j3QBDTocvgcDDogTVf2mt6XHgKYqWc3Gx1PRsngVVRqM2PytoC9XxtC7L2M8sNweByc86DHZHwR6Kb?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 43 | 9900038-1 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 62,826 | [kUKifSoG…rECX](https://explorer.solana.com/tx/kUKifSoGVgreQQ4hokCt9FQtUYK4TCUo3rymWBjq6kTCCSyu1Cd947M1wP1Wuf11Ld7HE3pJcAQ8QR8weTgrECX?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 44 | 9900038-1 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 47,699 | [66Ksa9Jq…UxV2](https://explorer.solana.com/tx/66Ksa9Jq7CmM4JMHtNfQXxECmjz8iQXF8cVWfzPTPNhTWafT65iovgErX54mtSoNizfyqgzpzkL6MsSecctBUxV2?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 45 | 9900038-1 정산 | `settle_voyage` | 성공 |  | 10,000 | 88,322 | [3vxb4UNP…UWJp](https://explorer.solana.com/tx/3vxb4UNPaoETJq8G4Zij4c1uEXFZULdvAdFJXwuJq1mmfgWrTBGK6Mn1VrKXE2Yp7o26YPU9gSzqZ1NpGZ2AUWJp?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 46 | 9900038-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 57,136 | [4AFEa5bd…nL62](https://explorer.solana.com/tx/4AFEa5bdbGsHtc14JZFJ6dNdFGUHQ86tHLpJSQL1F24NJpwRx7yYPt6zbQioDZ33X3Z9rYtCJH3b93PaLrkinL62?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 47 | 9900038-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 43,786 | [3Jv1HztW…Jh1H](https://explorer.solana.com/tx/3Jv1HztWYQwhtcBsKsTN6ieUogAVo2ryhm3bwbJc3T6TJY1vZJcAMaXmCSRT2i5HZwg6CJ598p2vPKynR6QrJh1H?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 48 | 9900038-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 85,691 | [5LREPhtN…aV2k](https://explorer.solana.com/tx/5LREPhtNanXivgHyhzAUTCBMQyNXf9MqkpVi8RXS1WSLJ5esucEtvE6CWJv2iSyq6qptWGmbyFHQqHSvFGataV2k?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 49 | 미승인 지갑 적격 승인 | `approve_investor` | 성공 |  | 10,000 | 51,844 | [5TMzyoEG…8NJp](https://explorer.solana.com/tx/5TMzyoEGpLZ95MV5rAF9dLBkPqQsonWkvsS6SasHbZEnC77TTjMuvD9pgPMiMvJJXXfwyCAcpPDmQAjfavmk8NJp?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 50 | 분배금 청구(2차) | `claim` | 성공 |  | 10,000 | 29,297 | [5F8CxbaG…arnh](https://explorer.solana.com/tx/5F8CxbaGtBQkdVavzwhZkdauLoGY1a1mGtYYAdrExf3g9L1pTFCWTM5geVbnJt2C3WtbYZVQiSEML46aBwSharnh?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |

<p>표 2. 단계별 트랜잭션</p>

## 2. 항차 1건의 산정·정산 비용

대상은 IMO 9900014의 1항차이며 지급액은 19,787,637원이다.

| 명령 | 수수료(lamports) | 연산량(CU) | 탐색기 |
|---|---|---|---|
| `verify_voyage`(절감량 산정) | 10,000 | 48,534 | [링크](https://explorer.solana.com/tx/5o8YsBAuKEFfdawtMPvYEDL84L3izeEuaYWrQ2n5ptcp8VFJwQCuvnTc4dAyAhSbWwNbhp9FbCojPQsAsQkbcWWg?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| `settle_voyage`(분배) | 10,000 | 88,848 | [링크](https://explorer.solana.com/tx/47TTuzHgCEPgqvMPLNMjRYrbD3f6FC1W86wrpfeNxgWmBZ9RvKPvKh8u5N9MJSrEAerABGT4r3NAV2NU6xKdeH2C?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899) |
| 합계 | 20,000 (0.000020 SOL) | 137,382 | |

<p>표 3. 산정과 정산의 수수료 합</p>

운항보고 제출(`submit_voyage`)은 수수료 10,000 lamports, 연산량 59,334 CU이고 항차 계정의 임대료가 따로 든다.
