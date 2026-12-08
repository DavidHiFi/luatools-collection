import { IconsModule, definePlugin, sleep, callable, Field, Toggle, TextField, Button } from "@steambrew/client"
import { useState, useEffect } from "react"

// @ts-ignore
let store: any;
let pluginConfig = {
    name: "Lua Tools",
	replace: true,
	show_disabled: false
};

const CONFIG_KEY = "clem.la.luatools-collection.config";

let refreshTimer: ReturnType<typeof setInterval>;
let refreshing = false;
let lastSignature = "";

// Last-check status shown on the settings page.
type CheckStatus = { checkedAt: number | null; failed: boolean; message: string };
let checkStatus: CheckStatus = { checkedAt: null, failed: false, message: "" };
const statusListeners = new Set<() => void>();

function setCheckStatus(failed: boolean, message: string) {
	checkStatus = { checkedAt: Date.now(), failed, message };
	statusListeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
}

function describeError(e: unknown): string {
	const text = e instanceof Error ? e.message : String(e ?? "");
	return text ? text.slice(0, 120) : "unknown error";
}

function formatTime(ms: number): string {
	return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });
}

// A corrupt or odd saved value must never stop the plugin starting: keep only known keys of the right type.
function loadStoredConfig(): Partial<typeof pluginConfig> {
	try {
		const raw = localStorage.getItem(CONFIG_KEY);
		if (!raw) return {};
		const value = JSON.parse(raw);
		if (!value || typeof value !== "object" || Array.isArray(value)) return {};
		const clean: Partial<typeof pluginConfig> = {};
		if (typeof value.name === "string" && value.name.trim()) clean.name = value.name;
		if (typeof value.replace === "boolean") clean.replace = value.replace;
		if (typeof value.show_disabled === "boolean") clean.show_disabled = value.show_disabled;
		return clean;
	} catch (e) {
		console.error("[luatools-collection] Saved settings unreadable, using defaults", e);
		return {};
	}
}

function parseIds(raw: string): number[] {
	let decoded = raw;
	try {
		const value = JSON.parse(raw);
		if (typeof value === "string") decoded = value;
	} catch { /* Older backends return plain CSV. */ }
	return [...new Set(decoded.split(",").map(Number).filter(id => Number.isSafeInteger(id) && id > 0))].sort((a, b) => a - b);
}

async function DoStuff(force = true) {
	if (refreshing) return;
	refreshing = true;
	try {
		const ids = parseIds(await callable<[{ showDisabled: boolean }], string>('luatools_get_ids')({showDisabled: pluginConfig.show_disabled}));
		const signature = JSON.stringify([pluginConfig, ids]);
		if (!force && signature === lastSignature) {
			setCheckStatus(false, `${ids.length} games, no change`);
			return;
		}
		console.log("[luatools-collection] Refreshing collection")

		const coll = store.GetUserCollectionsByName(pluginConfig.name)?.[0] || store.NewUnsavedCollection(pluginConfig.name, null, [])
		if (!coll) {
			setCheckStatus(true, "Steam did not give back a collection to fill");
			return console.log("[luatools-collection] No collection found")
		}

		// Clearing if needed
		if (pluginConfig.replace) {
			coll.RemoveApps([...coll.allApps]);
		}

		for (const id of ids) {
			coll.m_setAddedManually.add(id)
			coll.apps.add(id)
		}

		coll.Save()
		store.SaveCollection(coll)
		lastSignature = signature;
		setCheckStatus(false, `${ids.length} games in the collection`);
	} catch (e) {
		setCheckStatus(true, describeError(e));
		throw e;
	} finally {
		refreshing = false;
	}
}

async function pluginMain() {
	console.log("[luatools-collection] Frontend startup")
	
	// @ts-ignore
    await App.WaitForServicesInitialized();

    while (
		// @ts-ignore
        typeof collectionStore === 'undefined'
    ) { await sleep(100) }
	// @ts-ignore
	store = collectionStore

	
	pluginConfig = { ...pluginConfig, ...loadStoredConfig() };
    console.log("[luatools-collection] Merged config:", pluginConfig);

	await DoStuff()
	refreshTimer = setInterval(() => { DoStuff(false).catch(console.error); }, 15000);

}





// Settings

const SingleSetting = (props: any) => {
    const [boolValue, setBoolValue] = useState(false);
    const [isDisabled, setIsDisabled] = useState(false);
    const [busy, setBusy] = useState(false);

    const saveConfig = () => {
        try { localStorage.setItem(CONFIG_KEY, JSON.stringify(pluginConfig)); } catch (e) { console.error("[luatools-collection] Could not save settings", e); }
    };



    useEffect(() => {
        if (props.type === "bool") {
            setBoolValue(pluginConfig[props.name]);
        }

        if (props.readonly) {
            setIsDisabled(true);
        }
    }, []);

	switch (props.type) {
		case "bool":
			return (
				<Field label={props.label} description={props.description} bottomSeparator= {props.bottomSeparator || "standard"} focusable>
					<Toggle disabled={isDisabled} value={boolValue} onChange={(value) => { setBoolValue(value); pluginConfig[props.name] = value; saveConfig(); }} />
				</Field>
			);

		case "text":
			return (
				<Field label={props.label} description={props.description} bottomSeparator={props.bottomSeparator || "standard"} focusable>
					<TextField disabled={isDisabled} defaultValue={pluginConfig[props.name]} onChange={(e: React.ChangeEvent<HTMLInputElement>) => { pluginConfig[props.name] = e.currentTarget.value; saveConfig(); }} />
				</Field>
			);

		case "button":
			return (
				<Field label={props.label} description={props.description} bottomSeparator= {props.bottomSeparator || "standard"} focusable>
					<Button disabled={isDisabled || busy} onClick={async () => {
						if (busy) return;
						setBusy(true);
						try { await props.action() } catch (e) { console.error(e) }
						setBusy(false);
					}}>{busy ? "Refreshing..." : (props.buttonLabel || "Refresh")}</Button>
				</Field>
			)
	} 
}

const StatusLine = () => {
	const [, setTick] = useState(0);
	useEffect(() => {
		const listener = () => setTick(n => n + 1);
		statusListeners.add(listener);
		return () => { statusListeners.delete(listener); };
	}, []);

	let text: string;
	if (checkStatus.checkedAt === null) {
		text = "Not checked yet. The list is checked every 15 seconds.";
	} else if (checkStatus.failed) {
		text = `Last check failed at ${formatTime(checkStatus.checkedAt)}: ${checkStatus.message}. The collection keeps its earlier games, and the next try is within 15 seconds.`;
	} else {
		text = `Last checked at ${formatTime(checkStatus.checkedAt)}: ${checkStatus.message}.`;
	}
	return <Field label="Status" description={text} bottomSeparator="none" focusable />;
};

const SettingsContent = () => {
	return (
        <div>
            <SingleSetting name="name" type="text" label="Collection name" description="The name of the targeted collection" />
            <SingleSetting name="replace" type="bool" label="Empty the collection before adding" description="Will remove previously added games to get current ones only." bottomSeparator="none" />
            <SingleSetting name="show_disabled" type="bool" label="Show disabled games" description="Shouldn't be visible in the library but still.." />

			{/* Empty */}
			<Field bottomSeparator="thick"></Field>

			<SingleSetting name="refresh" type="button" label="Refresh collection" buttonLabel="Refresh now" description="Check the Lua script list now instead of waiting for the next 15 second check." bottomSeparator="standard" action={DoStuff} />
			<StatusLine />

		</div>
	);
};


export default definePlugin(async () => {
	await pluginMain()
	return {
		title: "Lua Tools Collection",
		icon: <IconsModule.Settings />,
		content: <SettingsContent />,
		onDismount: () => clearInterval(refreshTimer)
	}
})
