use dojo_starter::models::*;

// Interface for the Flappy Bird game
#[starknet::interface]
pub trait IActions<T> {
    fn start_game(ref self: T, difficulty: u32);
    fn submit_score(ref self: T, score: u32);
}

// dojo decorator
#[dojo::contract]
pub mod actions {
    use super::IActions;
    use starknet::{ContractAddress, get_caller_address};
    use dojo_starter::models::{PlayerFlappy, FlappySession};

    use dojo::model::ModelStorage;
    use dojo::event::EventStorage;

    const MIN_D: u32 = 1_u32;
    const MAX_D: u32 = 5_u32;

    #[derive(Copy, Drop, Serde)]
    #[dojo::event]
    pub struct GameStarted {
        #[key]
        pub player: ContractAddress,
        pub difficulty: u32,
    }

    #[derive(Copy, Drop, Serde)]
    #[dojo::event]
    pub struct ScoreSubmitted {
        #[key]
        pub player: ContractAddress,
        pub score: u32,
        pub best_score: u32,
        pub difficulty: u32,
    }

    #[abi(embed_v0)]
    impl ActionsImpl of IActions<ContractState> {
        fn start_game(ref self: ContractState, mut difficulty: u32) {
            let mut world = self.world_default();
            let player = get_caller_address();

            if difficulty < MIN_D { difficulty = MIN_D; }
            if difficulty > MAX_D { difficulty = MAX_D; }

            let session = FlappySession { player, difficulty, active: true };
            world.write_model(@session);

            let stats: PlayerFlappy = world.read_model(player);
            if stats.player != player {
                let init = PlayerFlappy { player, last_score: 0_u32, best_score: 0_u32, last_difficulty: MIN_D };
                world.write_model(@init);
            }

            world.emit_event(@GameStarted { player, difficulty });
        }

        fn submit_score(ref self: ContractState, score: u32) {
            let mut world = self.world_default();
            let player = get_caller_address();

            let mut session: FlappySession = world.read_model(player);
            if !session.active { return; }
            session.active = false;
            world.write_model(@session);

            let mut stats: PlayerFlappy = world.read_model(player);
            if stats.player != player {
                stats = PlayerFlappy { player, last_score: score, best_score: score, last_difficulty: session.difficulty };
            } else {
                stats.last_score = score;
                stats.last_difficulty = session.difficulty;
                if score > stats.best_score { stats.best_score = score; }
            }
            world.write_model(@stats);

            world.emit_event(@ScoreSubmitted { player, score, best_score: stats.best_score, difficulty: session.difficulty });
        }
    }

    #[generate_trait]
    impl InternalImpl of InternalTrait {
    /// Use the default namespace "dojo_starter".
        fn world_default(self: @ContractState) -> dojo::world::WorldStorage {
            self.world(@"dojo_starter")
        }
    }
}
