# 트랜잭션 링크 표

이 문서는 `scripts/tx-links.ts`가 `scripts/e2e.ts`의 실행 기록으로 만든 생성물이다. 직접 고치지 않는다.

| 항목 | 값 |
|---|---|
| 클러스터 | Solana devnet |
| 프로그램 | `AZqaZWK4qHdZume7GsxDLTVqXMCr2VbCqyPJoa2Tjfen` |
| 풀 | [2928519617416518238](https://explorer.solana.com/address/7DgN4jkG4vsh8rEujhqF9NebAUus9MrUf5VixHDB5rPU?cluster=devnet) |
| 실행 시각(UTC) | 2026-12-08T05:24:06.831Z |
| 트랜잭션 | 51건(성공 40건, 거절 11건) |
| 세션 생성 시간 | 9.3초(트랜잭션 9건) |
| 세션 하나의 비용 | 0.015156 SOL(수수료와 계정 임대료, 릴레이어 부담) |
| 항차 1건 흐름의 비용 | 0.017327 SOL(세션 생성과 거절 시연 포함) |
| 세션 완주 비용 | 0.030404 SOL(항차 전부 제출·검증·정산, 청구 2회, 미승인 지갑 승인까지) |

<p>표 1. 실행 개요</p>

## 1. 단계별 트랜잭션

거절된 트랜잭션도 사전 시뮬레이션 없이 보내 서명이 체인에 남는다. 수수료 단위는 lamports, 연산량 단위는 CU다.

| # | 단계 | 명령 | 결과 | 오류 사유 | 수수료 | 연산량 | 탐색기 |
|---|---|---|---|---|---|---|---|
| 1 | 세션 생성 | `create_pool` | 성공 |  | 10,000 | 106,552 | [2QduSTWm…dvAD](https://explorer.solana.com/tx/2QduSTWmTYEgqERDYTihQ1tZbGLwECPbucTySmYh3TUH79D631VRu7RYA738V2nL35YyuyrpLjQuTVBgbmFsdvAD?cluster=devnet) |
| 2 | 세션 생성 | `mint_to` | 성공 |  | 10,000 | 36,489 | [251gysqC…hiR6](https://explorer.solana.com/tx/251gysqCUPp3aHyj9VsGXNErGtTMPYX3tAjFz49UfjAFeDPwB3fhEmaD3v7zUgP6jVcmHkNf1GfFbNYWYs3NhiR6?cluster=devnet) |
| 3 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 48,950 | [5mKoY2fk…5Twf](https://explorer.solana.com/tx/5mKoY2fkNP6BkkaDNxMaHBcTNWCEgUHm2433sb4XSQJyKgA1MmQ8m2p8eNMuuB2kVTofsho4gCkAwUgWURxR5Twf?cluster=devnet) |
| 4 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 50,450 | [4hjEaR6e…EcRQ](https://explorer.solana.com/tx/4hjEaR6eotga9jVEnAjvN1HB1DEe4TerRN1AiWZpkxNjSVSjzuCqEoSEi4JNP4hAz2H4rw19nd3hsBVMcG9vEcRQ?cluster=devnet) |
| 5 | 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 47,450 | [2d6zH2Zi…VMig](https://explorer.solana.com/tx/2d6zH2ZiJPZbGqx9xgRnrYH9RtTygmiCriHfGV7rnky22CfAxELybDZhZt3Lj6Jq7QGXZGPsaftZwFKqaAV3VMig?cluster=devnet) |
| 6 | 세션 생성 | `approve_investor` | 성공 |  | 10,000 | 50,001 | [5xCfR4yT…CNkj](https://explorer.solana.com/tx/5xCfR4yTAKPiQBrq1YyLPUyYWYuFUpffh375c7oWGXhrUZ1PLXEENLvRdmSGVpP1jsaKyxtk8p8yY8pMznvACNkj?cluster=devnet) |
| 7 | 세션 생성 | `approve_investor` | 성공 |  | 10,000 | 48,504 | [5ukyFFTg…Vi4S](https://explorer.solana.com/tx/5ukyFFTgWLLoezmrijF4j473J5KjGaS4JwZTQuDLsH9haqfETKNeQgLRmuVqGNHe5FAYRYZDYH8eoMVMNRtmVi4S?cluster=devnet) |
| 8 | 세션 생성 | `subscribe` | 성공 |  | 15,000 | 97,365 | [56iTrJzi…5eEA](https://explorer.solana.com/tx/56iTrJzi76jhVq2GzzprerKBUd7M62y7u6ChxJzvyQJ3hVLYbBcnqtYdjFFRTSNwGpAJrvdsEZJBJoV8jgZy5eEA?cluster=devnet) |
| 9 | 세션 생성 | `subscribe` | 성공 |  | 15,000 | 131,921 | [5kBQWaiu…LtXU](https://explorer.solana.com/tx/5kBQWaiusXj5Tn9cDqX1Mxd6xD5ptUPWNqRnvWVtdbMvaTG75uzZ93NhjxxXZzS6KKqEPmt8af18fpTQC1RhLtXU?cluster=devnet) |
| 10 | 청약 | `subscribe` | 성공 |  | 15,000 | 47,573 | [4SmQz16p…YWQH](https://explorer.solana.com/tx/4SmQz16poJNxZVLhUSakeE3vWBXjUNigZ46Ky48BxdFHsuUCxSWYMwXsXHt1Dc9M1XJU3hFFaUpwmXUMruaYWQH?cluster=devnet) |
| 11 | 한도 초과 청약 | `subscribe` | 거절 | 1인 한도 30,000,000원 초과 (InvestorCapExceeded, 6003) | 15,000 | 30,462 | [5QLnd6Q6…7DNe](https://explorer.solana.com/tx/5QLnd6Q6JqDsjTmjpFH76fpAYZhbYj7ECFmqRyCr6Q47oazXxnEr3pbwDE3zZLyPmDJjM538Tp8mmGy1M8oZ7DNe?cluster=devnet) |
| 12 | 풀 활성화 | `activate_pool` | 성공 |  | 10,000 | 20,419 | [Dogvqcdf…MrVo](https://explorer.solana.com/tx/Dogvqcdfoj2jnm6QV5oer4BcXXFFwJxDReS13opTRWtvkKHy3iqoAZkjQuEFytQ9LUFp5mu3RQ4N8wVi3GsMrVo?cluster=devnet) |
| 13 | 기준선 선박의 운항보고에 스크러버 미가동 표시 | `submit_voyage` | 거절 | 보퍼트 값이 범위 밖(12 초과, 또는 스크러버가 아닌 선박의 미가동 표시) (InvalidBeaufort, 6019) | 10,000 | 44,601 | [cHNTBHF6…kZRi](https://explorer.solana.com/tx/cHNTBHF6M8MWmGHd1oPv5Kh3Turm2nm8uwNx9PCqqrojLMvZkGfQPQkVSLK7ZhYSwyWoWrojF1iuV5p2Yc2kZRi?cluster=devnet) |
| 14 | 순서가 어긋난 운항보고 제출 | `submit_voyage` | 거절 | 항차 번호가 다음 순번이 아님(앞 항차를 먼저 제출해야 함) (InvalidVoyageNumber, 6020) | 10,000 | 41,627 | [2fxNuX8o…7UXE](https://explorer.solana.com/tx/2fxNuX8oF8xyK6jMVDHokefck9kLrp6LpQ4rgb9GPSdFJdcbFbQQVHAjFXVsxj7rsECPWEHr51SJBspEXrkv7UXE?cluster=devnet) |
| 15 | 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 56,421 | [4yuoPvT5…H5pm](https://explorer.solana.com/tx/4yuoPvT5nWhhG2j2xxGwJPCM21twViFWCwJD4rLdFPaUPy6YZdPa7wJA2xWYfVsv9DKpkwPmj7Bvn272iMG5H5pm?cluster=devnet) |
| 16 | 미검증 항차 정산 | `settle_voyage` | 거절 | 검증되지 않은 항차 (VoyageNotVerified, 6008) | 10,000 | 64,119 | [2pE1a7Hg…sGtn](https://explorer.solana.com/tx/2pE1a7Hga1g4cuqGEVXktcueUuF3KSoYjxxbpZm3S6XnKm54GsaSucAa8aguRGcs8D4HXKshTmi6bSt4WmVfsGtn?cluster=devnet) |
| 17 | 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 48,538 | [58j8qyyb…YtNd](https://explorer.solana.com/tx/58j8qyybFxJ4PLqUKQrS6Y7vHSzzPMYnED9aUZ8Ps2hYpkoWsemDEzBJE6HKa7L2eT1sjasaU5xWgh3mxuooYtNd?cluster=devnet) |
| 18 | 정산 | `settle_voyage` | 성공 |  | 10,000 | 88,848 | [29mwUMa8…DHXN](https://explorer.solana.com/tx/29mwUMa8LavVRUtxqohnUnhqgdR8oAYMfezS7BtzrJm665c7ZyfryJNuj9LxBpUQvS7rNNJ1K7g2ozjv7ERDDHXN?cluster=devnet) |
| 19 | 분배금 청구 | `claim` | 성공 |  | 10,000 | 24,797 | [42LHye9h…2YUC](https://explorer.solana.com/tx/42LHye9hUVsFwhMA8uqveUYnuYx3mCdx4SmD3cqX8VojorJQNzq5MkLKAayjKGZfVJY6Rh5Q5t56HPMqtsJV2YUC?cluster=devnet) |
| 20 | 청구액 없는 청구 | `claim` | 거절 | 청구할 분배금이 없음 (NothingToClaim, 6010) | 10,000 | 22,483 | [2uNPriZx…LLfv](https://explorer.solana.com/tx/2uNPriZxip3m19TC1jrXBvdMzkCZcG7BokxEDpapA96hk4tKudJpG7exLdA5zMgpGnTqKL84GgybNQt5UwUCLLfv?cluster=devnet) |
| 21 | 적격자 간 이전 | `transfer_units` | 성공 |  | 15,000 | 60,964 | [4w37MSm3…hZBN](https://explorer.solana.com/tx/4w37MSm3w78rwGYP9vNmnk35xYBu3qziT9S9BJTKbv1UtXDyCUYMkb4GKNmgg64eF1naUdpcnLr28FTNuzfYhZBN?cluster=devnet) |
| 22 | 받는 쪽 한도 초과 이전 | `transfer_units` | 거절 | 받는 지갑의 1인 한도 30,000,000원 초과 (InvestorCapExceeded, 6003) | 15,000 | 37,552 | [2bYztzUf…u66R](https://explorer.solana.com/tx/2bYztzUfNbtkBoJp8gZtt7Bva9Q4VqNp2tPoY4nCEtecZH5co7DLGX8PC8pcKaNBL13ML11U9igBBbKKFWcXu66R?cluster=devnet) |
| 23 | 미적격 지갑 이전 | `transfer_units` | 거절 | 받는 지갑이 적격 투자자가 아님 (NotEligible, 6002) | 15,000 | 28,473 | [3HaMoyQs…e4yU](https://explorer.solana.com/tx/3HaMoyQsAH3Z34XaCpAHVf1PfexskDvbLawcbxC858LHZdywtW7krABKV3Y8wJw1mo43aKpC7N6iBLa3NVjve4yU?cluster=devnet) |
| 24 | 승인된 적 없는 지갑 이전 | `transfer_units` | 거절 | 적격 승인을 받지 않은 지갑 (AccountNotInitialized, 3012) | 15,000 | 12,626 | [27LBauBR…SG5E](https://explorer.solana.com/tx/27LBauBRGB5e2fs7ypnSbj98CN44quHSNprKYBgd1w7QaK2AVGBWYDyxWo9ajqkWSfgCUxtbAbxZVbRsfiP2SG5E?cluster=devnet) |
| 25 | 자기 자신에게 이전 | `transfer_units` | 거절 | 보내는 지갑과 받는 지갑이 같음 (SelfTransfer, 6030) | 15,000 | 28,597 | [26GQeUA1…KGNk](https://explorer.solana.com/tx/26GQeUA1b5SN4txshKifPgvneo4YBFkUcELAXm2zygMmTHsoqsQuh8S719mCK2uvLkNcaEJQYbhDqM3EUZY6KGNk?cluster=devnet) |
| 26 | 적격 해제 | `approve_investor` | 성공 |  | 10,000 | 56,713 | [zoRSomBG…pgTR](https://explorer.solana.com/tx/zoRSomBGzQmAqYkfEHJhE16KaxiQYDfmis6bmgAVqFtLJB7NN23UJVwPAbtevaeb3XJeGmhJgctQ2aspd54pgTR?cluster=devnet) |
| 27 | 적격 해제된 지갑 이전 | `transfer_units` | 거절 | 받는 지갑이 적격 투자자가 아님 (NotEligible, 6002) | 15,000 | 37,473 | [4nXawNMU…NNzD](https://explorer.solana.com/tx/4nXawNMUetJnny1VUUxXMw9V9Hfrixq1Drr7jPACJ6MU1C79nX5pfP61ZQsS6CTzAh5URYtc1RkWbsTdDmcpNNzD?cluster=devnet) |
| 28 | 적격 승인 | `approve_investor` | 성공 |  | 10,000 | 56,712 | [24ccZQ2f…h2an](https://explorer.solana.com/tx/24ccZQ2f4z3qsJt4pDbrnRnReouH75hpVcrLLKDAxV2p6TR2KS6Ldf5jRsPzDbDhgQoyTLu1B2eGN9oYxud1h2an?cluster=devnet) |
| 29 | 지갑 직접 전송 | `transfer_checked` | 거절 | 동결된 계정에서는 직접 이전할 수 없음 (AccountFrozen, 17) | 10,000 | 15,219 | [5tkZPByk…QQ6D](https://explorer.solana.com/tx/5tkZPByk6HH3TDst8FedC3kZo6qH3ptHfpZGcog89voNw8Zsci2edsbZZhCswnismy4WwNaxfsFeWLAQqS8fQQ6D?cluster=devnet) |
| 30 | 총량 대사(일치) | `reconcile_supply` | 성공 |  | 10,000 | 14,563 | [2LoSdTWk…tpvA](https://explorer.solana.com/tx/2LoSdTWkjCZ2pc5ep8mLtQ9ZmXiz8e9BnDRZW8bSEaYHnsgJy5KmFssc83UwgFJeRoFbY5NwLTz2FnHjTqJWtpvA?cluster=devnet) |
| 31 | 총량 대사(불일치) | `reconcile_supply` | 성공 |  | 10,000 | 14,562 | [15SnUoBT…Ds63](https://explorer.solana.com/tx/15SnUoBTBTmVMhDc5bfJ6hesh9Q92yPZtaBPuvqD7KfMaDiGddepbc6b4wuMKGmi21JicjeyFPAG2KqeUduDs63?cluster=devnet) |
| 32 | 9900014-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 51,694 | [amTFpT78…q8E7](https://explorer.solana.com/tx/amTFpT78hTWpMFqbAsAhS2H1ymk83nyp1CAMgvtMNBZZBv3JrjpJ4z7PNUWYZyr3ZLDgkzBaS9wwfSLYgGGq8E7?cluster=devnet) |
| 33 | 9900014-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 43,022 | [4da3yyfw…YhRq](https://explorer.solana.com/tx/4da3yyfwqisp46Z1ZKPWbsHGzmk5ZJWRCwwP7bqnuvtinUbixj6MyeHE85D2LTaryEEDDuLhsxu7GDz1V58SYhRq?cluster=devnet) |
| 34 | 9900014-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 85,165 | [3xe8J3ft…aGVL](https://explorer.solana.com/tx/3xe8J3ft2jPRjLSmnpkHa5JAzF1wmrgcPuTTVqZPDvmg2FcDMMA6UysaHB1z5nemrEdqRQhMx8ZcGKyGm4CVaGVL?cluster=devnet) |
| 35 | 9900026-1 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 48,994 | [4hyWUGZ1…wkeu](https://explorer.solana.com/tx/4hyWUGZ1bhEuz7YqjUBnXpfi61RStdVKzgx6JxjVFsSVtxNsXeyjpHrP89hr2vBYF2VKvfYYd51EvSfMvqTcwkeu?cluster=devnet) |
| 36 | 9900026-1 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 39,419 | [4HB9pJpY…MMaM](https://explorer.solana.com/tx/4HB9pJpYxmGu1XWq8xEJEMmWcAqvt6SdiZxpq94qHriRjv9AhwR9ez3WCASEKjH2fYJFEsyQ757S3n3EddtUMMaM?cluster=devnet) |
| 37 | 9900026-1 정산 | `settle_voyage` | 성공 |  | 10,000 | 82,551 | [RNM9XthF…2uo4](https://explorer.solana.com/tx/RNM9XthFWSUYVDRufAoqMdEqozXh8ptM56bD2UHyhpBoEZCci7TAUbX7kfooqKtrm3GDQA2ZSJgaCzcfuLu2uo4?cluster=devnet) |
| 38 | 9900026-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 49,467 | [4UFnvjZD…UWQz](https://explorer.solana.com/tx/4UFnvjZD3ieewzVePHGq8paD57h6JaotwphVubQKcJf9uit7Limqs6qu7rGxrSsZ6JjKMTX6kLHdVPy8mwRWUWQz?cluster=devnet) |
| 39 | 9900026-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 42,303 | [5Zx2LJWK…Zk77](https://explorer.solana.com/tx/5Zx2LJWKDtxrTpkaD22wkDouPiJMLZ3RvaJfRjvuFRarkvFvD7ER4g2riNN2j97QQevRF8wnfRG5jNLn1v65Zk77?cluster=devnet) |
| 40 | 9900026-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 84,639 | [3G1QP4xR…oSLB](https://explorer.solana.com/tx/3G1QP4xRQWUVzuRPDtKEqdRD1dnssuizwrk6mT9wy9U2ycRpZphsQvk8uhDUnvKdEsc4f5apgA9thNkaaKcboSLB?cluster=devnet) |
| 41 | 9900026-3 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 51,696 | [A2FiMtpg…8f2r](https://explorer.solana.com/tx/A2FiMtpgJuM5EVXAut9xdNSAHdYNFNSbFHzSgZdy2wQFFbZxTEyiD9ZpFNc6hF859gGR8s5vuYWxNqCGsxn8f2r?cluster=devnet) |
| 42 | 9900026-3 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 43,165 | [67PdovWZ…vVDc](https://explorer.solana.com/tx/67PdovWZMgGwCpz2qhGXw3xJ7Q72LS3whdkZf2TmzmwQRDy3qFxst7fJufTdPA25AsdpDmbCPHkFso9MV8NJvVDc?cluster=devnet) |
| 43 | 9900026-3 정산 | `settle_voyage` | 성공 |  | 10,000 | 73,566 | [hZudfktm…ZqhB](https://explorer.solana.com/tx/hZudfktmhoGCSgBUKnwgG8WTe9UpVQYPpV5UziqsMgbFzaDzaxRmnXrWzV2LepF15TWQkKWHTrRbG16n7UvZqhB?cluster=devnet) |
| 44 | 9900038-1 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 61,410 | [5ELMgjqy…muxg](https://explorer.solana.com/tx/5ELMgjqyhAffg9yH3iRUVJkfvsa6bxpqCr2K1sEBYvBD5NzWqqk2Eo9et82FGAMb3kcDWYaZJQwPxzL2o1B1muxg?cluster=devnet) |
| 45 | 9900038-1 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 47,703 | [22cX6N94…gjtQ](https://explorer.solana.com/tx/22cX6N94BNRWsuHQGbnaBmJh3yva3exfMBozXggD2KbhDcA1MLS1c4yWAUFri4UTXCZQWnaYkqUjT1fTpjZwgjtQ?cluster=devnet) |
| 46 | 9900038-1 정산 | `settle_voyage` | 성공 |  | 10,000 | 88,392 | [3gyDz12B…6jED](https://explorer.solana.com/tx/3gyDz12BSbDwRGvHRwFpJb83azJMrK4D8bLvNZDZPbHJbMkSuSzRFJ4fSLiCAjkCM9onj7jf7irqLEKLLkTF6jED?cluster=devnet) |
| 47 | 9900038-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 54,205 | [4Q3uHMc6…vbEv](https://explorer.solana.com/tx/4Q3uHMc6Cea54h89LaaqCazdm8zRM3YVrrqLrVkXmCFbt2N7q9tZoBXFVEWgbyY3RqRwEsscm9oSrEp17wPivbEv?cluster=devnet) |
| 48 | 9900038-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 43,790 | [2V2wS8JT…d7xz](https://explorer.solana.com/tx/2V2wS8JT31C4jTCNkcVzVc21Hh7aULwR4DXGrdvb26j3ZWDN9E1Le1AbyS37aaf6wd76iy9bkF2aXkT4bCZbd7xz?cluster=devnet) |
| 49 | 9900038-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 85,761 | [4NMTL1xF…fPzk](https://explorer.solana.com/tx/4NMTL1xFrZ4bTQVsByF9DMFdR2xBhsQ17dnAe1dbZuQexHMwcKxmbvugd2NoAPJRCXpgELpKv8CMVkEDXLfxfPzk?cluster=devnet) |
| 50 | 미승인 지갑 적격 승인 | `approve_investor` | 성공 |  | 10,000 | 50,001 | [5XngDQ8a…6VEt](https://explorer.solana.com/tx/5XngDQ8a3u46SCr89EPj8tc8r9SU2PEizayY5wHeNrNv7XjCybdQHV5KAKU5nTnSaFJ6MJ1T2EKBWqURGnyQ6VEt?cluster=devnet) |
| 51 | 분배금 청구(2차) | `claim` | 성공 |  | 10,000 | 24,797 | [kzkG4pDa…fsXe](https://explorer.solana.com/tx/kzkG4pDa7FEmdrtog6bvewQpXbEMcZiduTxoB8EmHhEsqTcYur3nTHTuXKVYD1v9KouaVkzhvMQDr6MWPFwfsXe?cluster=devnet) |

<p>표 2. 단계별 트랜잭션</p>

## 2. 항차 1건의 산정·정산 비용

대상은 IMO 9900014의 1항차이며 지급액은 19,787,637원이다.

| 명령 | 수수료(lamports) | 연산량(CU) | 탐색기 |
|---|---|---|---|
| `verify_voyage`(절감량 산정) | 10,000 | 48,538 | [링크](https://explorer.solana.com/tx/58j8qyybFxJ4PLqUKQrS6Y7vHSzzPMYnED9aUZ8Ps2hYpkoWsemDEzBJE6HKa7L2eT1sjasaU5xWgh3mxuooYtNd?cluster=devnet) |
| `settle_voyage`(분배) | 10,000 | 88,848 | [링크](https://explorer.solana.com/tx/29mwUMa8LavVRUtxqohnUnhqgdR8oAYMfezS7BtzrJm665c7ZyfryJNuj9LxBpUQvS7rNNJ1K7g2ozjv7ERDDHXN?cluster=devnet) |
| 합계 | 20,000 (0.000020 SOL) | 137,386 | |

<p>표 3. 산정과 정산의 수수료 합</p>

## 3. 가격차 방식(스크러버) 풀

풀은 [부산 스크러버 리스 1호(모의) 10884670711592763532](https://explorer.solana.com/address/DmQ4X9vCvq6WoTGbPLsXReC7Znkmc3GCcGuTyytgZM86?cluster=devnet)이고 선박은 스크러버 1척이다. 절감액은 스크러버 가동 구간의 고유황유 소모량을 저유황유로 대체했을 때의 연료비(등가 보정 적용)에서 실제 고유황유 연료비를 뺀 값이다. 산정에 쓴 가격차는 258,609원/t이다. 이 풀의 생성부터 청구까지 릴레이어가 낸 비용은 0.018162 SOL이다.

| 항차 | 대상 소모량(kg) | 인정량(kg) | 절감액(원) | 지급액(원) | 검증 연산량(CU) | 정산 연산량(CU) | 검증 | 정산 |
|---|---|---|---|---|---|---|---|---|
| 9900041-1 | 525,330 | 520,076 | 111,292,766 | 55,646,383 | 38,168 | 83,671 | [링크](https://explorer.solana.com/tx/3iuHn1kP9DcSfR9j4outTcBU2MEV9metYjvLA83ErxW5T3quuKBfaZVNT4EkhgWnL71T7wdqaxGb4G8rb2V4adJB?cluster=devnet) | [링크](https://explorer.solana.com/tx/3LRtJWMa38sG9W56iBshiWjDTvqcQqFhKRZ1qpiBht6r7K7r8tCAGGMMYRXCrXjvBA5EGiUUwdpiabp8cXUNj8hu?cluster=devnet) |
| 9900041-2 | 512,620 | 507,493 | 108,600,114 | 54,300,057 | 40,872 | 86,300 | [링크](https://explorer.solana.com/tx/x5io6qBkMA3GTzaHJkw9R5ekDj75XcHoGz2LHVWoWJXo1DSLHN7uVS8tuhKrpqzr9opT9K2UX8mFzWnfGGzPqF3?cluster=devnet) | [링크](https://explorer.solana.com/tx/2SfCmYVUwZK7Z9HTzveZDb6bgE5XepRchrri1qmtVX2ZsZirN6V6FoeVJxHwkUyS92R2REbBjdzBjdwRoJJR86NW?cluster=devnet) |
| 9900041-3 | 0 | 0 | 0 | 0 | 41,647 | 75,730 | [링크](https://explorer.solana.com/tx/ZfnZeh2TnzwypQmBthVQHuGfGMP5r2u5MzrJna2HrZHkKZBdA7kF74cd75cHeKaXT6wQvDT3H5Vj7ZnV3y2pQSt?cluster=devnet) | [링크](https://explorer.solana.com/tx/2upnmHsEndGAYBDjEiabJaGzzZyCPw2SY9Fi7kh65wCGyQBNz4fk5yo7MywGSsvDr9votAPowVB5NUwMoeLUm96V?cluster=devnet) |

<p>표 4. 스크러버 항차의 산정 결과와 연산량. 지급액 0은 스크러버 고장으로 전 구간 미가동인 항차다</p>

| # | 단계 | 명령 | 결과 | 오류 사유 | 수수료 | 연산량 | 탐색기 |
|---|---|---|---|---|---|---|---|
| 1 | 스크러버 세션 생성 | `create_pool` | 성공 |  | 10,000 | 93,060 | [5zNakt61…ZeeX](https://explorer.solana.com/tx/5zNakt61a4cddugK6aYyK5NaiFDx6UbNYfhakbB2TeJT7qMrvr58zJSNN8RSFth3mMfsp26iD9FnKawTec8kZeeX?cluster=devnet) |
| 2 | 스크러버 세션 생성 | `mint_to` | 성공 |  | 10,000 | 45,489 | [4HVa7F7V…9rVA](https://explorer.solana.com/tx/4HVa7F7VHM6t7qFkvuo4dzVwdgH7kRH7q7AbgG5oNon1AnaugJmepYfKsEoZhKdeu4Y7YcsJiYLWTLD9Njfm9rVA?cluster=devnet) |
| 3 | 스크러버 세션 생성 | `register_vessel` | 성공 |  | 10,000 | 47,029 | [5TEA9nMa…tG3r](https://explorer.solana.com/tx/5TEA9nMaytNtbRAnFNbSEQTt5nsPLFd6ByA8okKiYPrcfkXk2AxcrbUdq1K227Evi6BrnqcE8fp47BrPtexttG3r?cluster=devnet) |
| 4 | 스크러버 세션 생성 | `approve_investor` | 성공 |  | 10,000 | 60,505 | [2fcURT68…SpMc](https://explorer.solana.com/tx/2fcURT68KDksZHwPkKSrUVh9VSfcv1NCNsZg7y9zYtXqWamvQQuQWUYH57MqNBXx1qjRAiyv36z5wG8pg8EhSpMc?cluster=devnet) |
| 5 | 스크러버 세션 생성 | `approve_investor` | 성공 |  | 10,000 | 62,008 | [64SiKG9d…gZzt](https://explorer.solana.com/tx/64SiKG9dxnRwTEpDcqfASLZgpjTJcEaQXwvHSYeFw9w6r24YUq6MguiQeuzsdneFp1tJpdK3eHfBmTiN99txgZzt?cluster=devnet) |
| 6 | 스크러버 세션 생성 | `subscribe` | 성공 |  | 15,000 | 98,873 | [UEXviDVw…kW3F](https://explorer.solana.com/tx/UEXviDVw69mZPq9q2qmood5DATDyiYkAxGKibqHU4umTW3zidVTDCtqGqGRw9EHsJmyHpE9aWpzu7PaHgqHkW3F?cluster=devnet) |
| 7 | 스크러버 세션 생성 | `subscribe` | 성공 |  | 15,000 | 104,929 | [3xKBL3M4…gL7e](https://explorer.solana.com/tx/3xKBL3M4P4HSnJy86eNM6WGV2r3XYRyVJPWJxdQ6wCQyjCaRmKnDV9X7MFapjrrK9cm7nHTgECPrnrPkMk5ygL7e?cluster=devnet) |
| 8 | 청약 | `subscribe` | 성공 |  | 15,000 | 49,077 | [5qfr3f4g…PsRh](https://explorer.solana.com/tx/5qfr3f4gSoU5bgCNpWenuuNDMcMX8gabh1iyxdokcneBXHnYSm9qZonpAqv5G8iZoEqBr11YLTvy6Bqn5d8APsRh?cluster=devnet) |
| 9 | 한도 초과 청약 | `subscribe` | 거절 | 1인 한도 30,000,000원 초과 (InvestorCapExceeded, 6003) | 15,000 | 31,966 | [3rYH13xo…j5gv](https://explorer.solana.com/tx/3rYH13xoHn7LQ6LXdiGetSk7zjsMAsY21NHBgZ4i87N98dADhCuyLjGratiW8uPP9nffwbKbGkvAk2EWDJ3fj5gv?cluster=devnet) |
| 10 | 풀 활성화 | `activate_pool` | 성공 |  | 10,000 | 20,423 | [4JyAUD48…gy3q](https://explorer.solana.com/tx/4JyAUD48oWeJZ1MxPQ425BJfvtgPm11Yk9eFS7Zzsxzni1FeuDgwG7sjonEVJWbNecpUa911P9ACcJxEGTmYgy3q?cluster=devnet) |
| 11 | 일 최대 소모량을 넘는 운항보고 | `submit_voyage` | 거절 | 구간 소모량이 일 최대 소모량을 넘음 (FuelExceedsDailyMax, 6033) | 10,000 | 38,335 | [BaaVJq2c…yALH](https://explorer.solana.com/tx/BaaVJq2cZyMeZHYKDpEFri33UFniXUXQcaJHvrse5cP1n4djRGmfB2zjQj6RLFhwz75b9CH9ZuxD527MQwbyALH?cluster=devnet) |
| 12 | 9900041-1 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 47,994 | [mfu9pMya…DBVF](https://explorer.solana.com/tx/mfu9pMyabVfN5sQS1tBvp1ZeZfJ249JnaTeS6hXYUA8RMBXw1wARnnxM52YZ4dMqeCgNoq34TKgHkswHZzVDBVF?cluster=devnet) |
| 13 | 가격 0으로 검증 | `verify_voyage` | 거절 | 연료 가격이 0 (InvalidPrice, 6023) | 10,000 | 25,553 | [3WXkF6bG…eVL9](https://explorer.solana.com/tx/3WXkF6bGRZxdNq6HAnp8NjAMhM9peVQp9y1jqqE2gJStVMmypZRNJoJTpsXmew4UfoPm2GMPx6k2JmmtDqw5eVL9?cluster=devnet) |
| 14 | 미검증 항차 정산 | `settle_voyage` | 거절 | 검증되지 않은 항차 (VoyageNotVerified, 6008) | 10,000 | 61,019 | [448JhACN…ddaa](https://explorer.solana.com/tx/448JhACNUC6QT5TSWnrKHmqmaMdQ4kRrF8BTVv6wfyJFSz67RomUnjxXh2aBcQmPBcfCQdd1i663YTEHeNo5ddaa?cluster=devnet) |
| 15 | 9900041-1 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 38,168 | [3iuHn1kP…adJB](https://explorer.solana.com/tx/3iuHn1kP9DcSfR9j4outTcBU2MEV9metYjvLA83ErxW5T3quuKBfaZVNT4EkhgWnL71T7wdqaxGb4G8rb2V4adJB?cluster=devnet) |
| 16 | 9900041-1 정산 | `settle_voyage` | 성공 |  | 10,000 | 83,671 | [3LRtJWMa…j8hu](https://explorer.solana.com/tx/3LRtJWMa38sG9W56iBshiWjDTvqcQqFhKRZ1qpiBht6r7K7r8tCAGGMMYRXCrXjvBA5EGiUUwdpiabp8cXUNj8hu?cluster=devnet) |
| 17 | 9900041-2 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 53,725 | [2RiQdQi8…Q1VR](https://explorer.solana.com/tx/2RiQdQi8Gpb4HueNnoXiL9T4MsQWuieuAW2VUheGEhdQQR3qdTfyeRmQpVZ14J226hG8quLoQxnNG1Q2PWBhQ1VR?cluster=devnet) |
| 18 | 9900041-2 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 40,872 | [x5io6qBk…PqF3](https://explorer.solana.com/tx/x5io6qBkMA3GTzaHJkw9R5ekDj75XcHoGz2LHVWoWJXo1DSLHN7uVS8tuhKrpqzr9opT9K2UX8mFzWnfGGzPqF3?cluster=devnet) |
| 19 | 9900041-2 정산 | `settle_voyage` | 성공 |  | 10,000 | 86,300 | [2SfCmYVU…86NW](https://explorer.solana.com/tx/2SfCmYVUwZK7Z9HTzveZDb6bgE5XepRchrri1qmtVX2ZsZirN6V6FoeVJxHwkUyS92R2REbBjdzBjdwRoJJR86NW?cluster=devnet) |
| 20 | 9900041-3 운항보고 제출 | `submit_voyage` | 성공 |  | 10,000 | 61,477 | [ufELWfxr…FwTC](https://explorer.solana.com/tx/ufELWfxr38aR7nC4eZbHaCQgP5LvKoMrFxGuHTBrhzXjj6FgAwjEcDtrLhHTXum8yUyP16PXnHJdC7diHCGFwTC?cluster=devnet) |
| 21 | 9900041-3 검증 승인 | `verify_voyage` | 성공 |  | 10,000 | 41,647 | [ZfnZeh2T…pQSt](https://explorer.solana.com/tx/ZfnZeh2TnzwypQmBthVQHuGfGMP5r2u5MzrJna2HrZHkKZBdA7kF74cd75cHeKaXT6wQvDT3H5Vj7ZnV3y2pQSt?cluster=devnet) |
| 22 | 9900041-3 정산 | `settle_voyage` | 성공 |  | 10,000 | 75,730 | [2upnmHsE…m96V](https://explorer.solana.com/tx/2upnmHsEndGAYBDjEiabJaGzzZyCPw2SY9Fi7kh65wCGyQBNz4fk5yo7MywGSsvDr9votAPowVB5NUwMoeLUm96V?cluster=devnet) |
| 23 | 분배금 청구 | `claim` | 성공 |  | 10,000 | 33,801 | [uAZJcXyG…SsmJ](https://explorer.solana.com/tx/uAZJcXyGXTL54KuuzKbYGghTjs4Utb8ZDgSPkKDZMPvXwGBs1RN2DBvZ5KWX22x8mNShGyMQfbeX8LCQzjJSsmJ?cluster=devnet) |
| 24 | 명의 변경 | `transfer_units` | 성공 |  | 15,000 | 54,968 | [4LCqgRph…GmAr](https://explorer.solana.com/tx/4LCqgRphGSEYUmPHuRR3r1B211Aw6B6U61tdsSYx9KqrpWX9nfpyptLQJFnwVDB5hhrndjvykunSV3teQRJbGmAr?cluster=devnet) |
| 25 | 받는 쪽 한도 초과 명의 변경 | `transfer_units` | 거절 | 받는 지갑의 1인 한도 30,000,000원 초과 (InvestorCapExceeded, 6003) | 15,000 | 31,556 | [ZaVMJMKH…m1nd](https://explorer.solana.com/tx/ZaVMJMKHbYo8k8A7hzEG9ktacjZYpt7CeYkUokVBh6CEBy7KPQWmSp54axMnJdTLa5YfiRXAyHrhta2kPggm1nd?cluster=devnet) |
| 26 | 미적격 지갑 명의 변경 | `transfer_units` | 거절 | 받는 지갑이 적격 투자자가 아님 (NotEligible, 6002) | 15,000 | 32,977 | [2vMDDR4U…dpWA](https://explorer.solana.com/tx/2vMDDR4UKhTDYWRueSHMHE4QqiN775WQdJHMunGQbpBwyzzjqyX6PntDg1sfryv89f9UyL7SKv9YXj4EVqTGdpWA?cluster=devnet) |
| 27 | 승인된 적 없는 지갑 명의 변경 | `transfer_units` | 거절 | 적격 승인을 받지 않은 지갑 (AccountNotInitialized, 3012) | 15,000 | 12,630 | [4VokcMTw…tNSC](https://explorer.solana.com/tx/4VokcMTwJpNCR5gvpkZmg7vPDVQJicP4AyGAr5ri5hr56G1N25JHwZUmyEnqJn81xXqDubyMFoJXdyN1Y9gRtNSC?cluster=devnet) |

<p>표 5. 스크러버 풀의 단계별 트랜잭션</p>

운항보고 제출(`submit_voyage`)은 수수료 10,000 lamports, 연산량 56,421 CU이고 항차 계정의 임대료가 따로 든다.
