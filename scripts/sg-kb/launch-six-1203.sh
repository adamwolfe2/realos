#!/bin/zsh
# 2026-12-03: six new SG builds (WIP, vercel.app previews). Pop-up only on the sites (Leasing Performer, no chatbot embed).
# usage: zsh scripts/sg-kb/launch-six-1203.sh [--apply]
set -e
cd "$(dirname "$0")/../.."
R() { ./node_modules/.bin/tsx scripts/sg-property-launch.ts "$@" $EXTRA; }
EXTRA=$1
R --slug the-berkeley-place --name "The Berkeley Place" --appfolio-id 1254 --hosts the-berkeley-place.vercel.app --assistant Nina --color "#b83c26"
R --slug schafer-place --name "Schafer Place" --appfolio-id 170 --hosts schafer-place.vercel.app --assistant Elena --color "#c0303f"
R --slug rocwood-apartments --name "Rocwood Apartments" --appfolio-id 2510 --hosts rocwood-apartments.vercel.app --assistant Iris --color "#24452b"
R --slug 412-monte-vista --name "412 Monte Vista" --appfolio-id 221 --hosts 412-monte-vista.vercel.app --assistant Vera --color "#6f2a1d"
R --slug 45-w-10th --name "45 W. 10th Street" --appfolio-id 211 --hosts 45-w-10th.vercel.app --assistant Ruby --color "#131217"
R --slug 2731-durant --name "2731 Durant" --appfolio-id 782 --hosts 2731-durant.vercel.app --assistant Daisy --color "#5f6b55"
