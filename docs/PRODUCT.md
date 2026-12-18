# MeetM Product Direction

## Vision

MeetM should feel like a place to connect, not another generic dashboard or Discord clone.

## Core experience

1. Discover public rooms on the homepage.
2. Create a public or private party.
3. Request access to public parties; the host approves or rejects.
4. Join voice and text chat in the browser.
5. Allow participants to share a screen, with one active screen share per room.
6. Transfer host privileges when the host leaves.
7. End and clean up a room when its final participant leaves.

## Room lifecycle

- A host leaving does not automatically end the party.
- Host privileges transfer to an eligible remaining participant.
- Rejoining does not automatically restore host privileges.
- A host may explicitly end a party.
- Brief disconnect grace handling should prevent accidental room loss.
- Phone-as-Mic is a later feature, not part of the MVP.

## MVP

- Homepage and public room discovery
- Create public/private party
- Join requests and host approval
- Invite links for private parties
- Temporary guest display names
- Voice chat and text chat
- Host controls and room cleanup

Screen sharing and game metadata follow after the core create → join → voice flow is stable.
