//! Cross-check against the reference implementation: every voyage in
//! `data/voyages/*.json` is registered, submitted and verified on-chain and
//! the stored results must equal `data/expected.json` to the unit.

mod common;

use {
    alpha::{instructions::SubmitVoyageArgs, state::*},
    common::*,
    serde_json::Value,
    std::{fs, path::PathBuf},
};

fn load(relative: &str) -> Value {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../data")
        .join(relative);
    let text = fs::read_to_string(&path).unwrap_or_else(|e| panic!("{}: {e}", path.display()));
    serde_json::from_str(&text).unwrap()
}

fn uint(value: &Value, key: &str) -> u64 {
    value[key]
        .as_u64()
        .unwrap_or_else(|| panic!("`{key}` is not an unsigned integer"))
}

fn text<'a>(value: &'a Value, key: &str) -> &'a str {
    value[key]
        .as_str()
        .unwrap_or_else(|| panic!("`{key}` is not a string"))
}

fn fuel_grade(name: &str) -> FuelGrade {
    match name {
        "HFO" => FuelGrade::Hfo,
        "LFO" => FuelGrade::Lfo,
        "MDO" | "MGO" | "MDO_MGO" => FuelGrade::MdoMgo,
        "LNG" => FuelGrade::Lng,
        other => panic!("unknown fuel grade {other}"),
    }
}

fn curve(value: &Value) -> BaselineCurve {
    let grid: Vec<u32> = value["fuel_kg_per_day"]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| v.as_u64().unwrap() as u32)
        .collect();
    BaselineCurve {
        min_speed_centikn: uint(value, "min_speed_centikn") as u16,
        step_centikn: uint(value, "step_centikn") as u16,
        fuel_kg_per_day: grid.try_into().expect("16 grid points"),
        fit_a_micro: uint(value, "fit_a_micro"),
        fit_n_milli: uint(value, "fit_n_milli") as u16,
        fit_r2_bps: uint(value, "fit_r2_bps") as u16,
        baseline_days: uint(value, "baseline_days") as u16,
    }
}

fn port(code: &str) -> [u8; 5] {
    code.as_bytes().try_into().expect("5-character UN/LOCODE")
}

fn hash(hex: &str) -> [u8; 32] {
    assert_eq!(hex.len(), 64);
    let mut out = [0u8; 32];
    for (i, byte) in out.iter_mut().enumerate() {
        *byte = u8::from_str_radix(&hex[2 * i..2 * i + 2], 16).unwrap();
    }
    out
}

fn submit_args(input: &Value) -> SubmitVoyageArgs {
    let noon_reports = input["noon_reports"]
        .as_array()
        .unwrap()
        .iter()
        .map(|r| NoonReport {
            speed_centikn: uint(r, "speed_centikn") as u16,
            hours_x10: uint(r, "hours_x10") as u8,
            fuel_10kg: uint(r, "fuel_10kg") as u16,
            beaufort: uint(r, "beaufort") as u8,
        })
        .collect();
    SubmitVoyageArgs {
        voyage_no: uint(input, "voyage_no") as u32,
        departure_port: port(text(input, "departure_port")),
        arrival_port: port(text(input, "arrival_port")),
        departure_ts: input["departure_ts"].as_i64().unwrap(),
        arrival_ts: input["arrival_ts"].as_i64().unwrap(),
        distance_nm_x10: uint(input, "distance_nm_x10") as u32,
        hours_at_sea_x10: uint(input, "hours_at_sea_x10") as u32,
        cargo_tonnes: uint(input, "cargo_tonnes") as u32,
        loading_condition: match uint(input, "loading_condition") {
            0 => LoadingCondition::Laden,
            1 => LoadingCondition::Ballast,
            other => panic!("unknown loading condition {other}"),
        },
        fuel_grade: fuel_grade(text(input, "fuel_grade")),
        fuel_consumed_kg: uint(input, "fuel_consumed_kg"),
        eu_coverage_bps: uint(input, "eu_coverage_bps") as u16,
        report_hash: hash(text(input, "report_hash")),
        noon_reports,
    }
}

#[test]
fn on_chain_results_equal_reference_expected_values() {
    let vessels = load("vessels.json");
    let expected = load("expected.json");
    let expected = expected["voyages"].as_array().unwrap();
    assert!(!expected.is_empty());

    let mut env = Env::new(legacy_token_program());
    env.create_pool(pool_args()).unwrap();
    let verifier = env.verifier.insecure_clone();

    let mut checked = 0;
    for vessel in vessels["vessels"].as_array().unwrap() {
        env.imo = uint(vessel, "imo") as u32;
        let mut args = env.vessel_args();
        args.name = text(vessel, "name").to_string();
        args.device_kind = uint(vessel, "device_kind_code") as u8;
        args.baseline = [curve(&vessel["baseline"][0]), curve(&vessel["baseline"][1])];
        args.max_beaufort = uint(vessel, "max_beaufort") as u8;
        args.min_hours_x10 = uint(vessel, "min_hours_x10") as u8;
        args.bau_bps = uint(vessel, "bau_bps") as u16;
        args.uncertainty_bps = uint(vessel, "uncertainty_bps") as u16;
        args.charterer_share_bps = uint(vessel, "charterer_share_bps") as u16;
        env.register_vessel(args).unwrap();

        for key in vessel["voyages"].as_array().unwrap() {
            let key = key.as_str().unwrap();
            let voyage = load(&format!("voyages/{key}.json"));
            let want = &expected
                .iter()
                .find(|v| v["key"] == key)
                .unwrap_or_else(|| panic!("{key} missing from expected.json"))["result"];
            let args = submit_args(&voyage["program_input"]);
            let voyage_no = args.voyage_no;
            env.submit_voyage(args)
                .unwrap_or_else(|e| panic!("{key} submit: {}", e.meta.logs.join("\n")));
            env.verify_voyage_with(
                &verifier,
                voyage_no,
                true,
                0,
                uint(want, "fuel_price_krw_per_tonne"),
                uint(want, "eua_price_krw_per_tonne"),
                uint(want, "price_date") as u32,
            )
            .unwrap_or_else(|e| panic!("{key} verify: {}", e.meta.logs.join("\n")));

            let got = env.voyage_state(voyage_no);
            let pairs = [
                ("valid_days", got.valid_days as u64),
                ("excluded_days", got.excluded_days as u64),
                ("baseline_fuel_kg", got.baseline_fuel_kg),
                ("adjusted_baseline_kg", got.adjusted_baseline_kg),
                ("actual_fuel_kg", got.actual_fuel_kg),
                ("creditable_saving_kg", got.creditable_saving_kg),
                ("avoided_co2_kg", got.avoided_co2_kg),
                ("fuel_saving_krw", got.fuel_saving_krw),
                ("ets_saving_krw", got.ets_saving_krw),
                ("payable_krw", got.payable_krw),
                ("emission_factor_x1000", got.emission_factor_x1000 as u64),
            ];
            for (field, value) in pairs {
                assert_eq!(value, uint(want, field), "{key}: {field}");
            }
            checked += 1;
        }
    }
    assert_eq!(checked, expected.len(), "every expected voyage is checked");
}
