import pandas as pd
data = pd.read_csv("anilist_seasonal_20260508.csv")

df=pd.DataFrame(data)


df.to_json("output.json",orient='records',indent=4)
print("done")