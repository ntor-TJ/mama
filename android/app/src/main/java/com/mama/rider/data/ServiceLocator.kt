package com.mama.rider.data

import android.content.Context
import androidx.room.Room
import com.mama.rider.data.local.AppDatabase
import com.mama.rider.data.local.SecureStore
import com.mama.rider.data.network.ApiClient
import com.mama.rider.data.network.MamaApi

/**
 * Minimal manual DI. Keeps the scaffold dependency-injector-agnostic; swap for
 * Hilt when the graph grows.
 */
object ServiceLocator {
    lateinit var api: MamaApi
        private set
    lateinit var db: AppDatabase
        private set
    lateinit var secure: SecureStore
        private set

    fun init(context: Context) {
        api = ApiClient.create()
        db = Room.databaseBuilder(context, AppDatabase::class.java, "mama.db")
            // In production, attach a SQLCipher SupportFactory with a
            // Keystore-derived passphrase to encrypt the queue at rest.
            .fallbackToDestructiveMigration()
            .build()
        secure = SecureStore(context)
    }
}
