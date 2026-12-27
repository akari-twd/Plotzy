package net.reelfren.app

data class ServerEndpoint(
    val id: String,
    val label: String,
    val url: String,
    val host: String
)

object ServerRegistry {

    val servers: List<ServerEndpoint> = listOf(
        ServerEndpoint(
            id = "reelfren",
            label = "Reelfren (Primary)",
            url = "https://reelfren.net",
            host = "reelfren.net"
        ),
        ServerEndpoint(
            id = "dramabox",
            label = "DramaBox",
            url = "https://dramabox.dramafren.org",
            host = "dramabox.dramafren.org"
        ),
        ServerEndpoint(
            id = "mobiflixhub",
            label = "MobiflixHub",
            url = "https://temp.mobiflixhub.workers.dev/#home",
            host = "temp.mobiflixhub.workers.dev"
        ),
        ServerEndpoint(
            id = "netout",
            label = "NetOut",
            url = "https://netout-app.pages.dev/home",
            host = "netout-app.pages.dev"
        ),
        ServerEndpoint(
            id = "dulotv",
            label = "DuloTV",
            url = "https://dulotv.online",
            host = "dulotv.online"
        ),
        ServerEndpoint(
            id = "geminiflix",
            label = "GeminiFlix",
            url = "https://geminiflix.tuklasph.com/index.html",
            host = "geminiflix.tuklasph.com"
        ),
        ServerEndpoint(
            id = "netplex",
            label = "NetPlex",
            url = "https://netplex.fun",
            host = "netplex.fun"
        ),
        ServerEndpoint(
            id = "cinejoy",
            label = "CineJoy",
            url = "https://cinejoymovies.org/home",
            host = "cinejoymovies.org"
        )
    )

    val allowedHosts: Set<String> = hashSetOf(
        "reelfren.net",
        "dramabox.dramafren.org",
        "dramafren.org",
        "temp.mobiflixhub.workers.dev",
        "netout-app.pages.dev",
        "dulotv.online",
        "geminiflix.tuklasph.com",
        "tuklasph.com",
        "netplex.fun",
        "cinejoymovies.org"
    )

    fun defaultServer(): ServerEndpoint =
        servers.firstOrNull { it.url.equals(BuildConfig.TARGET_URL, ignoreCase = true) }
            ?: servers.first()

    fun findById(id: String?): ServerEndpoint? =
        servers.firstOrNull { it.id == id }

    fun findByHost(host: String?): ServerEndpoint? {
        val target = host?.lowercase()?.trim().orEmpty()
        if (target.isEmpty()) return null
        return servers.firstOrNull { target == it.host || target.endsWith(".${it.host}") }
    }
}
