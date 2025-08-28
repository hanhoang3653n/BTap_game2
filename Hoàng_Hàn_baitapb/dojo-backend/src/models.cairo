use starknet::{ContractAddress};

// === Flappy Bird ===
// Fly through gaps between pipes. Contract records last score, best score, and last difficulty used.

#[derive(Copy, Drop, Serde, Debug)]
#[dojo::model]
pub struct PlayerFlappy {
    #[key]
    pub player: ContractAddress,
    pub last_score: u32,
    pub best_score: u32,
    pub last_difficulty: u32,
}

#[derive(Copy, Drop, Serde, Debug)]
#[dojo::model]
pub struct FlappySession {
    #[key]
    pub player: ContractAddress,
    pub difficulty: u32,
    pub active: bool,
}
