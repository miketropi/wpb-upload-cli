import axios from 'axios';

export const restoreStart = async ({ site, auth, zipPath }) => {
	const res = await axios.post(
		`${site}/wp-json/worry-proof-backup/v1/restore-start`,
		{
			zip_path: zipPath
		},
		{
			headers: {
				Authorization: `Basic ${auth}`
			}
		}
	);

	return res.data;
};

export const restoreRun = async ({ site, auth, zipPath }) => {
	let done = false;

	while (!done) {
		try {
			const res = await axios.post(
				`${site}/wp-json/worry-proof-backup/v1/restore-run`,
				{
					zip_path: zipPath
				},
				{
					headers: {
						Authorization: `Basic ${auth}`
					}
				}
			);

			return res.data;
		} catch (err) {
			if (err.response?.status === 400) {
				done = true;
			} else {
				throw err;
			}
		}
	}
};